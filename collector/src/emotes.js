// Every emote with its picture, from Supercell's own Fan Kit (fankit.supercell.com: made for
// fan content, its robots.txt allows everything). Only the list is kept; the pictures load
// from the Fan Kit's image server, which allows that and shrinks them (?width=).
// Searched, not by its Emotes category: that misses 14 (checked 27 Dec 2026)
const LIST = 'https://fankit.supercell.com/api/assets/search/345?limit=100&order=NEWEST&q=emote&page=';
export const EMOTES_V = '1';  // raise when the reader changes: every page is read again
const IMG = /^https:\/\/media\.ffycdn\.net\/eu\/supercell\/([A-Za-z0-9]{8,40}\.png)\?/;
// Not emotes: the empty speech bubbles, banners the search finds too; and the second copies of three emotes
const SKIP = new Set([62955, 63305, 105567, 124465, 136160, 98147, 98141]), BANNER = /[BF]G(-\d+)?$/;

// One page a run. old: { items: [[id, file name, picture, YYYY-MM-DD added]] } newest first.
// Goes on to the next page (next) while a page has new ones, or to the last (all), else back to page 1
export async function readEmotes(old, page, all) {
  const res = await fetch(LIST + page, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; emote list reader)' } });
  if (!res.ok) throw new Error(`emotes ${res.status}`);
  const { data, hasMore } = await res.json();
  if (!Array.isArray(data) || (page === 1 && !data.length)) throw new Error('emotes: no list, page changed?');
  const items = new Map((old?.items || []).map(x => [x[0], x])), had = items.size;
  for (const d of data) {
    const img = IMG.exec(d.generic_url || '')?.[1];
    if (img && Number.isInteger(d.id) && !SKIP.has(d.id) && !BANNER.test(d.title)) items.set(d.id, [d.id, String(d.title || '').slice(0, 60), img, String(d.created || '').slice(0, 10)]);
  }
  const list = [...items.values()].sort((a, b) => (a[3] < b[3]) - (a[3] > b[3]) || b[0] - a[0]);
  return { items: list, next: hasMore && (all || items.size > had) ? page + 1 : 1 };
}
