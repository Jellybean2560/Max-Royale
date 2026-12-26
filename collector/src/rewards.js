// Free rewards for /rewards: Brawl Network's list plus the newest ones from
// RoyaleTools (both allow it in robots.txt and are credited in the app). Only the
// name, dates and Supercell's own claim link are taken — no pictures or text.
// Read with fixed patterns: a page without any reward counts as changed, and that
// site's rewards from the last good read stay.
const DAY = 864e5;
const STORE = 'https://store.supercell.com/clashroyale';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ', rsquo: '’', rarr: '→' };
const text = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&([a-z]+|#\w+);/gi, (m, e) => ENT[e.toLowerCase()] ?? ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

// "December 21st, 2026", or "December 26" (the last one that has been): UTC midnight
export function rewardDate(s, now) {
  const m = /([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?:, (\d{4}))?/.exec(s || ''), mo = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  if (mo < 0) return null;
  const y = new Date(now).getUTCFullYear(), t = Date.UTC(+m[3] || y, mo, +m[2]);
  return !m[3] && t > now + DAY ? Date.UTC(y - 1, mo, +m[2]) : t;
}
// Only Supercell's own links, rebuilt from the code; a site's creator code on the store link is left out
export function claimLink(href) {
  let u;
  try { u = new URL(String(href).replace(/&amp;/g, '&')); } catch (e) { return null; }
  if (u.protocol !== 'https:') return null;
  const code = u.searchParams.get('code') || '';
  if (u.hostname === 'link.clashroyale.com' && u.searchParams.get('action') === 'voucher' && /^[\w-]{8,64}$/.test(code))
    return { id: code.toLowerCase(), url: `https://link.clashroyale.com/en/?action=voucher&code=${code}` };
  return u.hostname === 'store.supercell.com' ? { id: '', url: STORE } : null;
}
// A store gift has no code: the sites' names for the same one differ ("2 Star Magic Chest", "2-Star Chest")
const storeId = name => 'store:' + name.toLowerCase().replace(/\b(evolution|evo|magic|lucky|1x|free)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const typeOf = n => /emote/i.test(n) ? 'emote' : /banner/i.test(n) ? 'banner' : /chest/i.test(n) ? 'chest' : /gold/i.test(n) ? 'gold' : /gem/i.test(n) ? 'gems' : 'other';
function reward(name, href, added, end, src) {
  const link = claimLink(href);
  name = text(name);
  return link && name ? { id: link.id || storeId(name), name, type: typeOf(name), url: link.url, added, end: end || null, src: [src] } : null;
}

export function parseBrawlNetwork(html, now) {
  const i = html.indexOf('Expired Clash Royale Rewards');
  return html.slice(0, i < 0 ? undefined : i).split(/<div class="(?:card|upcoming-card)[ "]/).slice(1).map(b => {
    const name = /<(div class="name"|h2)[^>]*>([\s\S]*?)<\/(?:div|h2)>/.exec(b)?.[2];
    const href = /href="(https:\/\/(?:link\.clashroyale|store\.supercell)\.com[^"]*)"/.exec(b)?.[1];
    // The store card without a gift on it has no date
    const added = rewardDate(/Added:\s*([^<]+)/.exec(b)?.[1], now);
    return name && href && added ? reward(name, href, added, Date.parse(/data-countdown-deadline="([^"]+)"/.exec(b)?.[1]) || null, 'bn') : null;
  }).filter(Boolean);
}
export function parseRoyaleTools(html, now) {
  return html.split(/<h2\b/).slice(1).map(b => {
    const name = /^[^>]*>([\s\S]*?)<\/h2>/.exec(b)?.[1];
    const href = /href="(https:\/\/(?:link\.clashroyale|store\.supercell)\.com[^"]*)"/.exec(b)?.[1];
    const added = rewardDate(/Posted ([A-Z][a-z]+ \d{1,2})/.exec(b)?.[1], now);
    return name && href && added ? reward(name, href, added, Date.parse(/dateTime="([^"]+)"/i.exec(b)?.[1]) || null, 'rt') : null;
  }).filter(Boolean);
}
// One list, newest first. first: when the collector saw it first (the app's "new").
// A site that couldn't be read (null) keeps its rewards from the list before.
export function mergeRewards(old, lists, now) {
  const before = new Map((old || []).map(r => [r.id, r])), out = new Map();
  for (const [src, list] of Object.entries(lists))
    for (const r of list || (old || []).filter(x => x.src.includes(src)).map(x => ({ ...x, src: [src] }))) {
      const x = out.get(r.id);
      if (!x) { out.set(r.id, { ...r, first: before.get(r.id)?.first ?? (old ? now : r.added) }); continue; }
      x.src = [...new Set([...x.src, ...r.src])];
      x.added = Math.min(x.added, r.added);
      x.end = x.end && r.end ? Math.max(x.end, r.end) : x.end || r.end;  // they differ: don't hide a live one
    }
  // The monthly store chest has one id: a later end date makes it a new one
  for (const r of out.values()) { const b = before.get(r.id); if (b?.end && r.end - b.end > 20 * DAY) r.first = now; }
  return [...out.values()].filter(r => !r.end || r.end > now).sort((a, b) => b.added - a.added || (a.id < b.id ? -1 : 1));
}

const SITES = { bn: ['https://brawlnetwork.com/cr-rewards/', parseBrawlNetwork], rt: ['https://www.royaletools.com/free-rewards', parseRoyaleTools] };
export async function readRewards(old, now) {
  const errors = [], lists = {};
  await Promise.all(Object.entries(SITES).map(async ([src, [url, parse]]) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; rewards reader)' } });
      if (!res.ok) throw new Error(res.status);
      const list = parse(await res.text(), now);
      if (!list.length) throw new Error('no rewards found, page changed?');
      lists[src] = list;
    } catch (e) { errors.push(`${src}: ${e.message}`); lists[src] = null; }
  }));
  if (!Object.values(lists).some(Boolean)) throw new Error(`rewards ${errors.join('; ')}`);
  return { items: mergeRewards(old?.items, { bn: lists.bn, rt: lists.rt }, now), error: errors.join('; ') };
}
