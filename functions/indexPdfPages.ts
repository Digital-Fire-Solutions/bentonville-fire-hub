import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { getDocument } from 'npm:pdfjs-dist@4.0.269';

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
    
    // Load PDF with pdfjs-dist
    const loadingTask = getDocument({ data: pdfBuffer });
    const pdfDoc = await loadingTask.promise;
    
    const totalPages = pdfDoc.numPages;
    const pages = [];

    // Extract text from each page
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      // Combine all text items
      const pageText = textContent.items
        .map(item => item.str)
        .join(' ')
        .trim();
      
      if (pageText) {
        // Extract keywords using LLM for better accuracy
        const keywordResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: `Extract key terms and keywords from this text. Focus on: chemical names, UN/NA numbers, guide numbers, hazard classes, emergency procedures, and important safety terms. Return as a JSON array of strings.

Text: ${pageText.substring(0, 2000)}`,
          response_json_schema: {
            type: "object",
            properties: {
              keywords: {
                type: "array",
                items: { type: "string" }
              }
            }
          }
        });

        pages.push({
          page_number: pageNum,
          content: pageText,
          keywords: keywordResult.keywords || []
        });
      }
    }

    // Delete existing index entries for this protocol
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({ 
      protocol_id: protocol_id 
    });
    
    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Create new index entries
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