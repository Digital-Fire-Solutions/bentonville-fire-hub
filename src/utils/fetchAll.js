/**
 * Reads every page of a filtered query instead of the first N records, so long
 * histories (shifts, leave) don't silently lose their oldest entries.
 */
export async function fetchAll(entity, query = {}, { sort, maxRows = 5000 } = {}) {
  const rows = [];
  let cursor;
  for (let i = 0; i < 40; i += 1) {
    const page = await entity.filter(query, { sort, limit: 500, ...(cursor ? { cursor } : {}) });
    const items = Array.isArray(page) ? page : (page?.items || []);
    rows.push(...items);
    if (Array.isArray(page) || !page?.has_more || !page?.next_cursor || rows.length >= maxRows) break;
    cursor = page.next_cursor;
  }
  return rows;
}