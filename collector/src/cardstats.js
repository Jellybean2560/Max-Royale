// Hitpoints, damage and the rest of a card at level 11, for /cardstats: the official
// API has none. From RoyaleTools' card pages (allowed in its robots.txt, credited in
// the app), a page or two a run: the site answers "Too many requests" to a burst.
// Only the normal card's table is read, not evolutions, heroes or hidden stats.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ' };
const text = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&([a-z]+|#\w+);/gi, (m, e) => ENT[e.toLowerCase()] ?? ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
// "P.E.K.K.A" → pekka, "X-Bow" → x-bow
export const slug = name => name.toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// [[label, value]], a part's name (Goblin Gang's Spear Goblins, an ability) as [name]
export function parseCard(html) {
  const end = html.search(/<caption[^>]*>(?:<[^>]+>)*(?:[^<]|<(?!\/caption))* stats(?:<[^>]+>)*<\/caption>/);
  if (end < 0) return null;
  const table = html.slice(end, html.indexOf('</table>', end)), out = [];
  for (const tr of table.slice(table.indexOf('<tbody')).split(/<tr\b/).slice(1)) {
    const label = /_statName[^>]*>([\s\S]*?)<\/span>\s*<\/span>|_statName[^>]*>([\s\S]*?)<\/th>/.exec(tr), value = /_statValue"[^>]*>([\s\S]*?)<\/td>/.exec(tr);
    if (label && value) out.push([text(label[1] ?? label[2]), text(value[1])]);
    else if (/<th/.test(tr)) { const t = text(tr.slice(tr.indexOf('>') + 1)); if (t) out.push([t]); }
  }
  return out.some(r => r.length === 2) ? out : null;
}

// One run: the PER_RUN cards read longest ago. old: { cards: { id: { t: read at, s: rows } } }.
// A card the site doesn't have (yet) keeps what it had and waits its turn again
export const PER_RUN = 2;
export async function readCardStats(old, catalog, now) {
  const was = old?.cards || {}, cards = {};
  for (const c of catalog) cards[c.id] = was[c.id] || { t: 0 };
  const next = [...catalog].sort((a, b) => cards[a.id].t - cards[b.id].t).slice(0, PER_RUN);
  let miss = 0;
  for (const c of next) {
    const res = await fetch(`https://www.royaletools.com/cards/${slug(c.name)}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; card stats reader)' } });
    if (!res.ok && res.status !== 404) throw new Error(`card stats ${res.status}`);
    const s = res.ok ? parseCard(await res.text()) : null;
    if (!s) miss++;
    cards[c.id] = { ...cards[c.id], t: now, ...(s ? { s } : {}) };
  }
  // Both unreadable: more likely a changed page than two missing cards
  return { cards, oldest: Math.min(...Object.values(cards).map(c => c.t)), error: miss === next.length ? `no stats on ${next.map(c => c.name).join(', ')}` : '' };
}
