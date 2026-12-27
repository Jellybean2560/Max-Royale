// Battle banner items added to Supercell's Fan Kit (fankit.supercell.com: made for fan content,
// its robots.txt allows everything) since the app's own list was made (banners/list.json,
// 27 Dec 2026). Only the list is kept; the pictures load from the Fan Kit's image server.
// The newest files of the whole kit, as many banners there aren't in its Battle Banners category;
// that category's newest page as well, for the ones whose name says nothing.
const URL_ = 'https://fankit.supercell.com/api/assets/search/345?limit=100&order=NEWEST&page=', KIND = '&asset-type16=Battle%20Banners';
const FROM = '2026-12-08T20:24:55';  // the list has everything up to here
const IMG = /^https:\/\/media\.ffycdn\.net\/eu\/supercell\/([A-Za-z0-9]{8,40}\.png)\?/;
const PAGES = 3;

async function page(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; banner list reader)' } });
  if (!res.ok) throw new Error(`banners ${res.status}`);
  const { data } = await res.json();
  if (!Array.isArray(data) || !data.length) throw new Error('banners: no list, page changed?');
  return data;
}
// 0 a frame, 1 a decoration, null not an item: a preview of a whole banner, or something else
export function bannerKind(title, w, h, sure) {
  const t = title.replace(/[-_ ]?\d+$/, '');
  if (/(BB|FULL|preview)$/i.test(t) || /^(card|item|tower_skin|trait|emote|badge)/i.test(t) || !w || !h) return null;
  if (/[a-z0-9_ ]BG$/i.test(t)) return w / h > 2 ? 0 : null;  // a few have empty space around them
  if (/[a-z0-9_ ]FG$/i.test(t)) return 1;
  if (!sure && !/banner/i.test(t)) return null;
  return w / h > 3.7 && w / h < 4.4 ? 0 : /banner_?\d*$/i.test(title) ? null : 1;
}
// old: { items: [[id, kind, file name, picture, YYYY-MM-DD]], last } newest first
export async function readBanners(old) {
  const last = old?.last || FROM, items = new Map((old?.items || []).map(x => [x[0], x]));
  let newest = last;
  const add = (list, sure) => {
    for (const d of list) {
      const at = String(d.created || ''), img = IMG.exec(d.generic_url || '')?.[1], title = String(d.title || '');
      if (at > newest) newest = at;
      if (at <= FROM || !img || !Number.isInteger(d.id) || items.has(d.id)) continue;
      const kind = bannerKind(title, d.width, d.height, sure);
      if (kind !== null) items.set(d.id, [d.id, kind, title.slice(0, 60), img, at.slice(0, 10)]);
    }
  };
  for (let p = 1; p <= PAGES; p++) {
    const list = await page(URL_ + p);
    add(list, false);
    if (String(list[list.length - 1].created || '') <= last) break;
  }
  add(await page(URL_ + 1 + KIND), true);
  return { items: [...items.values()].sort((a, b) => (a[4] < b[4]) - (a[4] > b[4]) || b[0] - a[0]), last: newest };
}
