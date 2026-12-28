// Tower skins newer than the app's own list (skins/list.json, 28 Dec 2026), from RoyaleTools'
// tower skins page (allowed in its robots.txt, credited in the app): one page a day, the list
// newest first. Only the name and the picture; the picture is kept in KV, served by /reward-img.
const PAGE = 'https://www.royaletools.com/tower-skins';
// Their picture's number is the skin's id: up to 1000 season skins, 1001+ the other ones, 2001+ from elsewhere
const inApp = n => n <= 91 || (n > 1000 && n <= 1065) || (n > 2000 && n <= 2004);
const ITEM = /<a\b[^>]*href="\/tower-skins\/[a-z0-9-]+"[^>]*>(?:(?!<\/a>)[\s\S])*?src="(\/cosmetics\/tower-skins\/towerskin(\d{1,5})\.webp)"((?:(?!<\/a>)[\s\S])*)<\/a>/g;
const ENT = { amp: '&', quot: '"', '#x27': "'", '#39': "'", lt: '<', gt: '>' };
const text = s => s.replace(/<[^>]*>/g, ' ').replace(/&([a-z]+|#\w+);/gi, (m, e) => ENT[e.toLowerCase()] ?? ' ').replace(/^[^>]*>/, '').replace(/\s+/g, ' ').trim().slice(0, 60);

// → [[id, name, picture]] of every skin on the page, newest first
export function parseSkins(html) {
  return [...html.matchAll(ITEM)].map(m => [+m[2], text(m[3]), 'https://www.royaletools.com' + m[1]]).filter(x => x[1]);
}
// old: { items: [[id, name, YYYY-MM-DD first seen]] } newest first
export async function readSkins(old, now) {
  const res = await fetch(PAGE, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; tower skin list reader)' } });
  if (!res.ok) throw new Error(`skins ${res.status}`);
  const all = parseSkins(await res.text());
  if (all.length < 100) throw new Error(`skins: ${all.length} on the page, page changed?`);
  const had = new Map((old?.items || []).map(x => [x[0], x])), day = new Date(now).toISOString().slice(0, 10);
  const late = all.filter(x => !inApp(x[0])), on = new Set(late.map(x => x[0]));
  return {
    items: [...late.map(([id, name]) => had.get(id) || [id, name, day]), ...[...had.values()].filter(x => !on.has(x[0]))],
    pics: late.map(([id, , url]) => ({ pic: { key: `skin-${id}`, url } })),
  };
}
