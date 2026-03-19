import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import * as pdfjsLib from 'npm:pdfjs-dist@4.0.379';

async function processIndexing(protocol_id, protocol_file_url, base44) {
  try {
    // Fetch the PDF
    const pdfResponse = await fetch(protocol_file_url);
    if (!pdfResponse.ok) {
      console.error('Failed to fetch PDF');
      return;
    }
    
    const pdfBuffer = await pdfResponse.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer });
    const pdfDoc = await loadingTask.promise;
    
    // Delete existing index entries
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({ 
      protocol_id: protocol_id 
    });
    
    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Extract text from each page
    const numPages = pdfDoc.numPages;
    
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      
      const words = pageText.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
      const uniqueWords = [...new Set(words)].slice(0, 20);
      
      await base44.asServiceRole.entities.ProtocolPageIndex.create({
        protocol_id: protocol_id,
        page_number: pageNum,
        content: pageText.substring(0, 5000),
        keywords: uniqueWords
      });
    }
    
    console.log(`Successfully indexed ${numPages} pages for protocol ${protocol_id}`);
  } catch (error) {
    console.error('Error in background indexing:', error);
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
    
    // Start background processing without awaiting
    processIndexing(protocol_id, protocol.file_url, base44);
    
    // Return immediately
    return Response.json({ 
      success: true, 
      message: 'Indexing started in background',
      protocol_id: protocol_id
    });

  } catch (error) {
    console.error('Error starting indexing:', error);
    return Response.json({ 
      error: error.message
    }, { status: 500 });
  }
});