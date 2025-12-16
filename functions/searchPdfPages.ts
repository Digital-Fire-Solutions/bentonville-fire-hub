import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { query, protocol_id, section } = await req.json();
    
    if (!query) {
      return Response.json({ error: 'query is required' }, { status: 400 });
    }

    // Build filter
    const filter = {};
    if (protocol_id) {
      filter.protocol_id = protocol_id;
    }

    // Get all indexed pages
    let allPages = await base44.entities.ProtocolPageIndex.list();
    
    // Filter by protocol_id if provided
    if (protocol_id) {
      allPages = allPages.filter(p => p.protocol_id === protocol_id);
    }
    
    // If section is provided, filter by protocols in that section
    if (section && !protocol_id) {
      const protocols = await base44.entities.Protocol.filter({ section: section });
      const protocolIds = protocols.map(p => p.id);
      allPages = allPages.filter(p => protocolIds.includes(p.protocol_id));
    }

    // Search for the query in content and keywords
    const searchTerm = query.toLowerCase();
    const matchingPages = allPages.filter(page => {
      const contentMatch = page.content.toLowerCase().includes(searchTerm);
      const keywordMatch = page.keywords.some(kw => kw.toLowerCase().includes(searchTerm));
      return contentMatch || keywordMatch;
    });

    // Get protocol details for each matching page
    const results = [];
    const protocolCache = {};
    
    for (const page of matchingPages) {
      if (!protocolCache[page.protocol_id]) {
        const protocols = await base44.entities.Protocol.filter({ id: page.protocol_id });
        protocolCache[page.protocol_id] = protocols[0];
      }
      
      const protocol = protocolCache[page.protocol_id];
      if (protocol) {
        // Extract a snippet around the match
        const contentLower = page.content.toLowerCase();
        const matchIndex = contentLower.indexOf(searchTerm);
        const snippetStart = Math.max(0, matchIndex - 100);
        const snippetEnd = Math.min(page.content.length, matchIndex + searchTerm.length + 100);
        const snippet = page.content.substring(snippetStart, snippetEnd);
        
        results.push({
          protocol_id: protocol.id,
          protocol_title: protocol.title,
          protocol_file_url: protocol.file_url,
          page_number: page.page_number,
          snippet: '...' + snippet + '...',
          keywords: page.keywords
        });
      }
    }

    // Sort by page number
    results.sort((a, b) => a.page_number - b.page_number);

    return Response.json({ 
      results: results,
      total_matches: results.length
    });

  } catch (error) {
    console.error('Error searching PDF pages:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});