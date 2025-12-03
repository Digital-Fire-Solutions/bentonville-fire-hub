import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { query, type } = await req.json();

    if (!query || query.trim().length < 2) {
      return Response.json({ error: 'Query must be at least 2 characters' }, { status: 400 });
    }

    const searchTerms = query.toLowerCase().trim().split(/\s+/);

    // Get all indexed protocols
    let indexedProtocols = await base44.entities.ProtocolSearchIndex.list();
    
    // Filter by type if specified
    if (type && type !== 'all') {
      indexedProtocols = indexedProtocols.filter(p => p.protocol_type === type);
    }

    const results = [];

    for (const indexed of indexedProtocols) {
      const matches = [];
      let score = 0;

      // Check title match (highest priority)
      const titleLower = (indexed.protocol_title || '').toLowerCase();
      for (const term of searchTerms) {
        if (titleLower.includes(term)) {
          score += 10;
          matches.push({
            type: 'title',
            text: indexed.protocol_title,
            highlight: highlightMatch(indexed.protocol_title, term)
          });
        }
      }

      // Check section/subcategory match
      const sectionLower = (indexed.section || '').toLowerCase();
      const subcategoryLower = (indexed.subcategory || '').toLowerCase();
      for (const term of searchTerms) {
        if (sectionLower.includes(term)) {
          score += 5;
        }
        if (subcategoryLower.includes(term)) {
          score += 5;
        }
      }

      // Check keywords match
      const keywords = indexed.keywords || [];
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        for (const term of searchTerms) {
          if (keywordLower.includes(term)) {
            score += 3;
            if (!matches.some(m => m.type === 'keyword' && m.text === keyword)) {
              matches.push({
                type: 'keyword',
                text: keyword,
                highlight: highlightMatch(keyword, term)
              });
            }
          }
        }
      }

      // Check content chunks for matches
      const chunks = indexed.content_chunks || [];
      for (const chunk of chunks) {
        const chunkLower = chunk.toLowerCase();
        for (const term of searchTerms) {
          if (chunkLower.includes(term)) {
            score += 1;
            // Only add first few content matches
            if (matches.filter(m => m.type === 'content').length < 3) {
              matches.push({
                type: 'content',
                text: truncateAroundMatch(chunk, term, 150),
                highlight: highlightMatch(truncateAroundMatch(chunk, term, 150), term)
              });
            }
          }
        }
      }

      // Check full content text
      const contentLower = (indexed.content_text || '').toLowerCase();
      for (const term of searchTerms) {
        if (contentLower.includes(term) && !matches.some(m => m.type === 'content')) {
          score += 1;
          matches.push({
            type: 'content',
            text: truncateAroundMatch(indexed.content_text, term, 150),
            highlight: highlightMatch(truncateAroundMatch(indexed.content_text, term, 150), term)
          });
        }
      }

      if (score > 0) {
        results.push({
          protocol_id: indexed.protocol_id,
          protocol_title: indexed.protocol_title,
          protocol_type: indexed.protocol_type,
          section: indexed.section,
          subcategory: indexed.subcategory,
          updated_date: indexed.last_indexed,
          score,
          matches: matches.slice(0, 5) // Limit to 5 matches per result
        });
      }
    }

    // Sort by score descending
    results.sort((a, b) => b.score - a.score);

    return Response.json({ 
      success: true,
      query,
      results: results.slice(0, 20), // Limit to top 20 results
      total: results.length
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});

function highlightMatch(text, term) {
  if (!text) return '';
  const regex = new RegExp(`(${escapeRegex(term)})`, 'gi');
  return text.replace(regex, '**$1**');
}

function truncateAroundMatch(text, term, maxLength) {
  if (!text) return '';
  const lowerText = text.toLowerCase();
  const lowerTerm = term.toLowerCase();
  const index = lowerText.indexOf(lowerTerm);
  
  if (index === -1) return text.substring(0, maxLength) + '...';
  
  const start = Math.max(0, index - 60);
  const end = Math.min(text.length, index + term.length + 90);
  
  let result = text.substring(start, end);
  if (start > 0) result = '...' + result;
  if (end < text.length) result = result + '...';
  
  return result;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}