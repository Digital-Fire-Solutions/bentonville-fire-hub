import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import * as pdfjsLib from 'npm:pdfjs-dist@4.0.379';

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
    
    // Load PDF document
    const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer });
    const pdfDoc = await loadingTask.promise;
    
    // Delete existing index entries for this protocol
    const existingEntries = await base44.asServiceRole.entities.ProtocolPageIndex.filter({ 
      protocol_id: protocol_id 
    });
    
    for (const entry of existingEntries) {
      await base44.asServiceRole.entities.ProtocolPageIndex.delete(entry.id);
    }

    // Extract text from each page in batches to avoid timeout
    const numPages = pdfDoc.numPages;
    const batchSize = 50;
    let totalIndexed = 0;
    
    for (let batchStart = 1; batchStart <= numPages; batchStart += batchSize) {
      const batchEnd = Math.min(batchStart + batchSize - 1, numPages);
      const batchEntries = [];
      
      for (let pageNum = batchStart; pageNum <= batchEnd; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        
        // Extract keywords (simple approach - get meaningful words)
        const words = pageText.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
        const uniqueWords = [...new Set(words)].slice(0, 20);
        
        batchEntries.push({
          protocol_id: protocol_id,
          page_number: pageNum,
          content: pageText.substring(0, 5000),
          keywords: uniqueWords
        });
      }
      
      // Bulk create entries for this batch
      for (const entry of batchEntries) {
        await base44.asServiceRole.entities.ProtocolPageIndex.create(entry);
      }
      
      totalIndexed += batchEntries.length;
    }

    return Response.json({ 
      success: true, 
      indexed_pages: totalIndexed,
      message: `Successfully indexed ${totalIndexed} pages`
    });

  } catch (error) {
    console.error('Error indexing PDF:', error);
    return Response.json({ 
      error: error.message,
      details: error.stack 
    }, { status: 500 });
  }
});