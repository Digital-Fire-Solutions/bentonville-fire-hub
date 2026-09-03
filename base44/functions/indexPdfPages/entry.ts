import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import { extractText } from 'npm:unpdf@1.8.1';

async function processIndexing(protocol_id, protocol_file_url, base44) {
  try {
    if (!protocol_file_url) {
      throw new Error('Protocol has no file_url');
    }

    // Fetch the PDF
    const pdfResponse = await fetch(protocol_file_url);
    if (!pdfResponse.ok) {
      throw new Error(`Failed to fetch PDF: ${pdfResponse.status} ${pdfResponse.statusText}`);
    }

    const pdfBuffer = await pdfResponse.arrayBuffer();
    const { totalPages, text } = await extractText(new Uint8Array(pdfBuffer), { mergePages: false });
    const pageTexts = Array.isArray(text) ? text : [text];

    // Delete existing index entries
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({
      protocol_id: protocol_id
    });

    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Index each page
    for (let i = 0; i < pageTexts.length; i++) {
      const pageText = pageTexts[i] || '';
      // Capture 3+ char words so acronyms like TXA, IV, IO are included
      const words = pageText.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
      const uniqueWords = [...new Set(words)].slice(0, 200);

      await base44.asServiceRole.entities.ProtocolPageIndex.create({
        protocol_id: protocol_id,
        page_number: i + 1,
        content: pageText.substring(0, 8000),
        keywords: uniqueWords
      });
    }

    return { success: true, pages_indexed: pageTexts.length };
  } catch (error) {
    console.error('Error in indexing:', error);
    return { success: false, error: error.message };
  }
}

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

    const protocols = await base44.asServiceRole.entities.Protocol.filter({ id: protocol_id });
    if (!protocols || protocols.length === 0) {
      return Response.json({ error: 'Protocol not found' }, { status: 404 });
    }

    const protocol = protocols[0];

    // Await indexing so we return the real result (not fire-and-forget)
    const result = await processIndexing(protocol_id, protocol.file_url, base44);

    if (!result.success) {
      return Response.json({
        error: result.error || 'Indexing failed'
      }, { status: 500 });
    }

    return Response.json({
      success: true,
      message: `Indexed ${result.pages_indexed} pages`,
      protocol_id: protocol_id,
      pages_indexed: result.pages_indexed
    });

  } catch (error) {
    console.error('Error starting indexing:', error);
    return Response.json({
      error: error.message
    }, { status: 500 });
  }
});