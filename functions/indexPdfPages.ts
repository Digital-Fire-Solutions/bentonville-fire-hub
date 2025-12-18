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
    
    // Use ExtractDataFromUploadedFile which handles PDFs efficiently
    const extractionResult = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
      file_url: protocol.file_url,
      json_schema: {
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

    if (extractionResult.status === 'error') {
      return Response.json({ 
        error: 'Failed to extract PDF content',
        details: extractionResult.details 
      }, { status: 500 });
    }

    // Delete existing index entries for this protocol
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({ 
      protocol_id: protocol_id 
    });
    
    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Create new index entries
    const pages = extractionResult.output?.pages || [];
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