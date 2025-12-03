import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { protocol_id, force_reindex } = await req.json();

    if (!protocol_id) {
      return Response.json({ error: 'protocol_id is required' }, { status: 400 });
    }

    // Get the protocol
    const protocols = await base44.entities.Protocol.filter({ id: protocol_id });
    if (!protocols || protocols.length === 0) {
      return Response.json({ error: 'Protocol not found' }, { status: 404 });
    }

    const protocol = protocols[0];

    // Check if already indexed (skip unless force_reindex is true)
    const existingIndex = await base44.asServiceRole.entities.ProtocolSearchIndex.filter({ protocol_id: protocol_id });
    
    if (existingIndex && existingIndex.length > 0 && !force_reindex) {
      // Check if protocol was updated after last index
      const lastIndexed = new Date(existingIndex[0].last_indexed);
      const protocolUpdated = new Date(protocol.updated_date);
      
      if (protocolUpdated <= lastIndexed) {
        return Response.json({ 
          success: true, 
          message: 'Protocol already indexed and up to date',
          skipped: true
        });
      }
    }

    // Extract text content from PDF using the LLM with file context
    const extractionResult = await base44.integrations.Core.ExtractDataFromUploadedFile({
      file_url: protocol.file_url,
      json_schema: {
        type: "object",
        properties: {
          full_text: {
            type: "string",
            description: "The complete text content extracted from the PDF"
          },
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                heading: { type: "string" },
                content: { type: "string" }
              }
            },
            description: "Text organized by sections/headings found in the document"
          },
          keywords: {
            type: "array",
            items: { type: "string" },
            description: "Important medical/procedural keywords found in the document"
          }
        }
      }
    });

    if (extractionResult.status === 'error') {
      return Response.json({ error: 'Failed to extract PDF content', details: extractionResult.details }, { status: 500 });
    }

    const extracted = extractionResult.output;

    // Break content into chunks for better search matching
    const contentChunks = [];
    if (extracted.sections && Array.isArray(extracted.sections)) {
      extracted.sections.forEach(section => {
        if (section.heading) {
          contentChunks.push(`${section.heading}: ${section.content || ''}`);
        } else if (section.content) {
          contentChunks.push(section.content);
        }
      });
    }

    // If no sections, chunk the full text
    if (contentChunks.length === 0 && extracted.full_text) {
      const sentences = extracted.full_text.split(/[.!?]+/).filter(s => s.trim().length > 20);
      for (let i = 0; i < sentences.length; i += 3) {
        contentChunks.push(sentences.slice(i, i + 3).join('. ').trim());
      }
    }

    const indexData = {
      protocol_id: protocol.id,
      protocol_title: protocol.title,
      protocol_type: protocol.type,
      section: protocol.section,
      subcategory: protocol.subcategory || '',
      content_text: extracted.full_text || '',
      content_chunks: contentChunks,
      keywords: extracted.keywords || [],
      last_indexed: new Date().toISOString()
    };

    if (existingIndex && existingIndex.length > 0) {
      await base44.asServiceRole.entities.ProtocolSearchIndex.update(existingIndex[0].id, indexData);
    } else {
      await base44.asServiceRole.entities.ProtocolSearchIndex.create(indexData);
    }

    return Response.json({ 
      success: true, 
      message: 'Protocol indexed successfully',
      chunks_created: contentChunks.length,
      keywords_found: (extracted.keywords || []).length
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});