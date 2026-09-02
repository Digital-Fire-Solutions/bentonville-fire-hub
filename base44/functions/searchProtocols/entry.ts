import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// In-memory cache of the search index. Serverless instances stay warm between
// invocations, so this turns repeat searches from a ~500ms DB round-trip into
// an in-memory scan of pre-lowercased fields. TTL keeps it fresh after re-indexing.
const CACHE_TTL_MS = 3 * 60 * 1000;
let indexCache = null; // { ts, records: SearchableRecord[] }

function toSearchable(raw) {
  return {
    protocol_id: raw.protocol_id,
    protocol_title: raw.protocol_title,
    protocol_type: raw.protocol_type,
    section: raw.section,
    subcategory: raw.subcategory,
    last_indexed: raw.last_indexed,
    titleLower: (raw.protocol_title || '').toLowerCase(),
    sectionLower: (raw.section || '').toLowerCase(),
    subcategoryLower: (raw.subcategory || '').toLowerCase(),
    keywords: raw.keywords || [],
    keywordsLower: (raw.keywords || []).map(k => k.toLowerCase()),
    chunks: raw.content_chunks || [],
    chunksLower: (raw.content_chunks || []).map(c => c.toLowerCase()),
    contentLower: (raw.content_text || '').toLowerCase(),
    contentOriginal: raw.content_text || ''
  };
}

async function getIndex(base44) {
  if (indexCache && Date.now() - indexCache.ts < CACHE_TTL_MS) {
    return indexCache.records;
  }
  const raw = await base44.asServiceRole.entities.ProtocolSearchIndex.list();
  indexCache = { ts: Date.now(), records: raw.map(toSearchable) };
  return indexCache.records;
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);

    // Enforce authentication — only logged-in users may search.
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { query, type } = await req.json();

    if (!query || query.trim().length < 2) {
      return Response.json({ error: 'Query must be at least 2 characters' }, { status: 400 });
    }

    const searchTerms = query.toLowerCase().trim().split(/\s+/);
    const records = await getIndex(base44);

    // Scope by type up front so we skip non-matching records entirely.
    const scoped = (type && type !== 'all')
      ? records.filter(p => p.protocol_type === type)
      : records;

    const results = [];

    for (const rec of scoped) {
      let score = 0;
      const matches = [];

      // Title (highest weight)
      for (const term of searchTerms) {
        if (rec.titleLower.includes(term)) {
          score += 10;
          matches.push({
            type: 'title',
            text: rec.protocol_title,
            highlight: highlightMatch(rec.protocol_title, term)
          });
        }
      }

      // Section / subcategory
      for (const term of searchTerms) {
        if (rec.sectionLower.includes(term)) score += 5;
        if (rec.subcategoryLower.includes(term)) score += 5;
      }

      // Keywords
      for (let i = 0; i < rec.keywordsLower.length; i++) {
        const kwLower = rec.keywordsLower[i];
        for (const term of searchTerms) {
          if (kwLower.includes(term)) {
            score += 3;
            if (!matches.some(m => m.type === 'keyword' && m.text === rec.keywords[i])) {
              matches.push({
                type: 'keyword',
                text: rec.keywords[i],
                highlight: highlightMatch(rec.keywords[i], term)
              });
            }
          }
        }
      }

      // Content chunks (preferred over full text — smaller & already snippeted)
      let contentMatchAdded = false;
      for (let i = 0; i < rec.chunksLower.length; i++) {
        const chunkLower = rec.chunksLower[i];
        for (const term of searchTerms) {
          if (chunkLower.includes(term)) {
            score += 1;
            if (matches.filter(m => m.type === 'content').length < 3) {
              matches.push({
                type: 'content',
                text: truncateAroundMatch(rec.chunks[i], term, 150),
                highlight: highlightMatch(truncateAroundMatch(rec.chunks[i], term, 150), term)
              });
            }
          }
        }
      }

      // Full content text fallback (only if no chunk matched)
      if (matches.filter(m => m.type === 'content').length === 0) {
        for (const term of searchTerms) {
          if (rec.contentLower.includes(term)) {
            score += 1;
            const snippet = truncateAroundMatch(rec.contentOriginal, term, 150);
            matches.push({
              type: 'content',
              text: snippet,
              highlight: highlightMatch(snippet, term)
            });
            contentMatchAdded = true;
            break;
          }
        }
      }
      void contentMatchAdded;

      if (score > 0) {
        results.push({
          protocol_id: rec.protocol_id,
          protocol_title: rec.protocol_title,
          protocol_type: rec.protocol_type,
          section: rec.section,
          subcategory: rec.subcategory,
          updated_date: rec.last_indexed,
          score,
          matches: matches.slice(0, 5)
        });
      }
    }

    results.sort((a, b) => b.score - a.score);

    return Response.json({
      success: true,
      query,
      results: results.slice(0, 20),
      total: results.length,
      cached: indexCache && Date.now() - indexCache.ts < CACHE_TTL_MS
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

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