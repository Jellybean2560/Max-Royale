// Free rewards for /rewards: Brawl Network's list plus the newest ones from
// RoyaleTools (both allow it in robots.txt and are credited in the app). Only the
// name, dates, Supercell's own claim link and the reward's picture (Supercell's art,
// see storePics()) are taken.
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
// Amounts one way: "50000x Gold", "50k Gold", "Gold x50,000" → "50,000 Gold" ("1x …" stays)
export function cleanName(name) {
  const s = name.replace(/(\d)[,.\u00a0 ](?=\d{3}(?!\d))/g, '$1').replace(/\b(\d+)k\b/gi, '$1000');
  const m = /\bx?(\d{3,})x?\b/i.exec(s);
  if (!m || !/\b(gold|gems?)\b/i.test(s)) return name;
  const rest = (s.slice(0, m.index) + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  return `${m[1].replace(/\B(?=(\d{3})+$)/g, ',')} ${rest}`;
}
// A store gift has no code: the sites' names for the same one differ ("2 Star Magic Chest", "2-Star Chest")
export const storeId = name => 'store:' + cleanName(name).toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/\b(evolution|evo|magic|lucky|1x|free)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const typeOf = n => /emote/i.test(n) ? 'emote' : /banner/i.test(n) ? 'banner' : /chest/i.test(n) ? 'chest' : /gold/i.test(n) ? 'gold' : /gem/i.test(n) ? 'gems' : 'other';
function reward(name, href, added, end, src) {
  const link = claimLink(href);
  name = cleanName(text(name));
  return link && name ? { id: link.id || storeId(name), name, type: typeOf(name), url: link.url, added, end: end || null, src: [src] } : null;
}

// The reward's picture on the page. Brawl Network's is a QR code with the reward in
// the middle (the app cuts it out), RoyaleTools' is the reward itself.
// key: the name it's kept and served under
export function picOf(src, url) {
  let u;
  try { u = new URL(String(url).replace(/&amp;/g, '&'), 'https://brawlnetwork.com'); } catch (e) { return null; }
  const ok = u.protocol === 'https:' && (src === 'bn' ? u.hostname === 'brawlnetwork.com' && u.pathname.startsWith('/assets/') : u.hostname === 'i.ibb.co');
  const file = u.pathname.split('/').pop().replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 70);
  return ok && file ? { key: `${src}-${file}`, url: u.origin + u.pathname } : null;
}
export function parseBrawlNetwork(html, now) {
  const i = html.indexOf('Expired Clash Royale Rewards');
  return html.slice(0, i < 0 ? undefined : i).split(/<div class="(?:card|upcoming-card)[ "]/).slice(1).map(b => {
    const name = /<(div class="name"|h2)[^>]*>([\s\S]*?)<\/(?:div|h2)>/.exec(b)?.[2];
    const href = /href="(https:\/\/(?:link\.clashroyale|store\.supercell)\.com[^"]*)"/.exec(b)?.[1];
    // The store card without a gift on it has no date
    const added = rewardDate(/Added:\s*([^<]+)/.exec(b)?.[1], now);
    const pic = picOf('bn', /(\/assets\/reward-thumbnails\/cr\/[\w.-]+)/.exec(b)?.[1] || /src="(\/assets\/cr\/[\w.-]+)"/.exec(b)?.[1]);
    const r = name && href && added && reward(name, href, added, Date.parse(/data-countdown-deadline="([^"]+)"/.exec(b)?.[1]) || null, 'bn');
    return r && { ...r, pic };
  }).filter(Boolean);
}
export function parseRoyaleTools(html, now) {
  const parts = html.split(/<h2\b/);
  return parts.slice(1).map((b, i) => {
    const name = /^[^>]*>([\s\S]*?)<\/h2>/.exec(b)?.[1];
    const href = /href="(https:\/\/(?:link\.clashroyale|store\.supercell)\.com[^"]*)"/.exec(b)?.[1];
    const added = rewardDate(/Posted ([A-Z][a-z]+ \d{1,2})/.exec(b)?.[1], now);
    // Its picture comes just before the title; a chest has none there
    const img = [...parts[i].slice(-9000).matchAll(/url=(https%3A%2F%2Fi\.ibb\.co%2F[^&"]+)/g)].pop()?.[1];
    const r = name && href && added && reward(name, href, added, Date.parse(/dateTime="([^"]+)"/i.exec(b)?.[1]) || null, 'rt');
    return r && { ...r, pic: img ? picOf('rt', decodeURIComponent(img)) : null };
  }).filter(Boolean);
}
// One list, newest first. first: when the collector saw it first (the app's "new").
// A site that couldn't be read (null) keeps its rewards from the list before.
export function mergeRewards(old, lists, now) {
  // Store ids made by an older storeId() are made again; two that turn out the same keep the earliest first
  old = old && old.map(r => r.id.startsWith('store:') ? { ...r, id: storeId(r.name) } : r);
  const before = new Map(), out = new Map();
  for (const r of old || []) { const b = before.get(r.id); before.set(r.id, b ? { ...r, first: Math.min(b.first, r.first) } : r); }
  for (const [src, list] of Object.entries(lists))
    for (const r of list || (old || []).filter(x => x.src.includes(src)).map(x => ({ ...x, src: [src] }))) {
      const x = out.get(r.id);
      if (!x) { out.set(r.id, { ...r, first: before.get(r.id)?.first ?? (old ? now : r.added) }); continue; }
      x.src = [...new Set([...x.src, ...r.src])];
      if (r.pic?.key.startsWith('rt-')) x.pic = r.pic;  // the clean one
      x.pic = x.pic || r.pic;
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

// Every picture is fetched once and kept in KV, so the app never loads one from the
// sites. `have`: the keys kept already. At most PICS_PER_RUN a run (50 subrequests)
const PICS_PER_RUN = 30, PIC_MAX = 400e3;
export const picKey = key => `reward-img:${key}`;
export async function storePics(items, have, kv) {
  const want = new Map(items.filter(r => r.pic && !have.includes(r.pic.key)).map(r => [r.pic.key, r.pic.url]));
  const got = await Promise.all([...want].slice(0, PICS_PER_RUN).map(async ([key, url]) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; rewards reader)' } });
      const type = (res.headers.get('Content-Type') || '').split(';')[0], body = await res.arrayBuffer();
      if (!res.ok || !/^image\/(png|webp|jpeg)$/.test(type) || !body.byteLength || body.byteLength > PIC_MAX) return null;
      await kv.put(picKey(key), body, { metadata: { type } });
      return key;
    } catch (e) { return null; }
  }));
  return [...have, ...got.filter(Boolean)];
}
