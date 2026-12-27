// Hitpoints, damage and the rest of a card at level 11, for /cardstats: the official
// API has none. From RoyaleTools' card pages (allowed in its robots.txt, credited in
// the app), a page or two a run: the site answers "Too many requests" to a burst.
// The normal card, its evolution and its hero; not the hidden stats.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ' };
const text = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&([a-z]+|#\w+);/gi, (m, e) => ENT[e.toLowerCase()] ?? ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
// "P.E.K.K.A" → pekka, "X-Bow" → x-bow
export const slug = name => name.toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// A table's rows: [label, value], and a part's name (Goblin Gang's Spear Goblin, an ability) as [name]
function rowsOf(table) {
  const out = [];
  for (const tr of table.slice(table.indexOf('<tbody')).split(/<tr\b/).slice(1)) {
    const label = /_statName[^>]*>([\s\S]*?)<\/span>\s*<\/span>|_statName[^>]*>([\s\S]*?)<\/th>/.exec(tr), value = /_statValue"[^>]*>([\s\S]*?)<\/td>/.exec(tr);
    if (label && value) out.push([text(label[1] ?? label[2]), text(value[1]).replace(/\s*Card \S+, the normal card has .*$/, '')]);
    else if (/<th/.test(tr)) { const t = text(tr.slice(tr.indexOf('>') + 1)); if (t) out.push([t]); }
  }
  return out;
}
// { s: rows, e, h: { d: what's different, s: the rest (left out when it's the card's own s) } }.
// A page has a table "<card> stats", then for "EVO <card>" and "Hero <card>" one of what
// differs and one of what's the same
export function parseCard(html) {
  const seen = { '': [], e: [], h: [] };
  for (let i = html.indexOf('<caption'); i >= 0; i = html.indexOf('<caption', i + 8)) {
    const part = html.slice(i, html.indexOf('</table>', i));
    const cap = text(part.slice(part.indexOf('>') + 1, part.indexOf('</caption>')));
    if (!/ stats$/.test(cap) || / hidden stats$/.test(cap)) continue;
    const rows = rowsOf(part);
    if (rows.some(r => r.length === 2)) seen[!seen[''].length ? '' : /^EVO /.test(cap) ? 'e' : /^Hero /.test(cap) ? 'h' : ''].push(rows);
  }
  const s = seen[''][0];
  if (!s) return null;
  const out = { s }, same = JSON.stringify(s), evo = html.indexOf('id="evolution-heading"');
  const cycles = evo < 0 ? '' : /(\d+)\s*Evolution cycle/.exec(html.slice(evo, evo + 600).replace(/<!--.*?-->/g, ''))?.[1];
  for (const k of ['e', 'h']) if (seen[k].length) {
    const [d, rest] = seen[k];
    out[k] = { d: k === 'e' && cycles ? [['Evolution cycles', cycles], ...d] : d, ...(rest && JSON.stringify(rest) !== same ? { s: rest } : {}) };
  }
  return out;
}

// The catalog cards named in a balance update ("Hero Bowler", "Goblins & Hero Goblins"); the
// longest names first, so "Goblin Giant" isn't the Giant too
export function changedCards(catalog, names) {
  const ids = new Set();
  let left = String(names || '');
  for (const c of [...catalog].sort((a, b) => b.name.length - a.name.length)) if (left.includes(c.name)) { ids.add(c.id); left = left.replaceAll(c.name, ' '); }
  return ids;
}

// One run: the PER_RUN cards due longest. A card is due when it was never read (spells first),
// daily while a recent balance update has changed it (changed: the names in it; the site can be
// late), every 3 days while the site has no stats for it (a new card), else after CHECK as a safety net. old: { cards: { id: { t: read at, v: CARDSTATS_V, …parseCard() } } }.
// A card the site doesn't have (yet) keeps what it had and waits its turn again
export const CARDSTATS_V = 2;  // raise when the reader changes: every card is read again
const PER_RUN = 2;
const NO_STATS = [28000006];  // the Mirror copies the last card: never read, not in cards
const DAILY = 24 * 36e5, CHECK = 30 * DAILY;
export async function readCardStats(old, catalog, now, changed = '') {
  catalog = catalog.filter(c => !NO_STATS.includes(c.id));
  const was = old?.cards || {}, cards = {};
  for (const c of catalog) cards[c.id] = !was[c.id] ? { t: 0 } : was[c.id].v === CARDSTATS_V ? was[c.id] : { ...was[c.id], t: 0 };
  const hot = changedCards(catalog, changed), spell = c => String(c.id).startsWith('28');
  const due = c => cards[c.id].t && cards[c.id].t + (hot.has(c.id) ? DAILY : cards[c.id].s ? CHECK : 3 * DAILY);
  const next = catalog.filter(c => due(c) <= now).sort((a, b) => due(a) - due(b) || spell(b) - spell(a)).slice(0, PER_RUN);
  let miss = 0;
  const had = next.some(c => cards[c.id].s);
  for (const c of next) {
    const res = await fetch(`https://www.royaletools.com/cards/${slug(c.name)}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; card stats reader)' } });
    if (!res.ok && res.status !== 404) throw new Error(`card stats ${res.status}`);
    const got = res.ok ? parseCard(await res.text()) : null;
    if (!got) miss++;
    cards[c.id] = { ...(got || cards[c.id]), t: now, v: CARDSTATS_V };
  }
  // Nothing readable, though there were stats before: more likely a changed page than a missing card
  // Looked at once a day at least, for cards new in the catalog
  return { cards, next: Math.min(now + DAILY, ...catalog.map(due)), error: had && miss === next.length ? `no stats on ${next.map(c => c.name).join(', ')}` : '' };
}
