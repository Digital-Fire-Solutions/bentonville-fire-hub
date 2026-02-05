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

    // Search for exact word matches (like Ctrl+F)
    const searchTerm = query.toLowerCase().trim();
    const matchingPages = allPages.filter(page => {
      const contentLower = page.content.toLowerCase();
      // Use word boundary regex for exact word matching
      const wordBoundaryRegex = new RegExp(`\\b${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const exactWordMatch = wordBoundaryRegex.test(page.content);
      // Also allow partial matches for flexibility (e.g., searching "gasoline" finds "gasoline")
      const partialMatch = contentLower.includes(searchTerm);
      return exactWordMatch || partialMatch;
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
        // Extract a snippet around the match with context
        const contentLower = page.content.toLowerCase();
        const matchIndex = contentLower.indexOf(searchTerm);
        const snippetStart = Math.max(0, matchIndex - 80);
        const snippetEnd = Math.min(page.content.length, matchIndex + searchTerm.length + 80);
        let snippet = page.content.substring(snippetStart, snippetEnd);
        
        // Highlight the exact match in the snippet
        const snippetLower = snippet.toLowerCase();
        const matchInSnippet = snippetLower.indexOf(searchTerm);
        if (matchInSnippet !== -1) {
          const before = snippet.substring(0, matchInSnippet);
          const match = snippet.substring(matchInSnippet, matchInSnippet + searchTerm.length);
          const after = snippet.substring(matchInSnippet + searchTerm.length);
          snippet = before + '**' + match + '**' + after;
        }
        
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