import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { protocol_id } = await req.json();
    
    if (!protocol_id) {
      return Response.json({ error: 'protocol_id is required' }, { status: 400 });
    }

    // Get the protocol
    const protocols = await base44.asServiceRole.entities.Protocol.filter({ id: protocol_id });
    if (!protocols || protocols.length === 0) {
      return Response.json({ error: 'Protocol not found' }, { status: 404 });
    }
    
    const protocol = protocols[0];
    
    // Fetch the PDF
    const pdfResponse = await fetch(protocol.file_url);
    if (!pdfResponse.ok) {
      return Response.json({ error: 'Failed to fetch PDF' }, { status: 500 });
    }
    
    const pdfBuffer = await pdfResponse.arrayBuffer();
    
    // Use InvokeLLM with file to extract page-by-page content
    const fileBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
    const formData = new FormData();
    formData.append('file', fileBlob, protocol.file_name || 'document.pdf');
    
    // Upload the file first
    const uploadResponse = await base44.asServiceRole.integrations.Core.UploadFile({ 
      file: fileBlob 
    });
    
    const fileUrl = uploadResponse.file_url;
    
    // Extract content with page information using LLM
    const extractionResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `Extract ALL text content from this PDF document. For each page, provide:
1. Page number
2. Full text content from that page
3. Key terms/keywords (chemical names, UN/NA numbers, guide numbers, hazard classes)

Format as JSON array where each element has: page_number, content, keywords`,
      file_urls: [fileUrl],
      response_json_schema: {
        type: "object",
        properties: {
          pages: {
            type: "array",
            items: {
              type: "object",
              properties: {
                page_number: { type: "number" },
                content: { type: "string" },
                keywords: { 
                  type: "array",
                  items: { type: "string" }
                }
              }
            }
          }
        }
      }
    });

    // Delete existing index entries for this protocol
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({ 
      protocol_id: protocol_id 
    });
    
    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Create new index entries
    const pages = extractionResult.pages || [];
    const createdEntries = [];
    
    for (const page of pages) {
      const entry = await base44.asServiceRole.entities.ProtocolPageIndex.create({
        protocol_id: protocol_id,
        page_number: page.page_number,
        content: page.content,
        keywords: page.keywords || []
      });
      createdEntries.push(entry);
    }

    return Response.json({ 
      success: true, 
      indexed_pages: createdEntries.length,
      message: `Successfully indexed ${createdEntries.length} pages`
    });

  } catch (error) {
    console.error('Error indexing PDF:', error);
    return Response.json({ 
      error: error.message,
      details: error.stack 
    }, { status: 500 });
  }
});