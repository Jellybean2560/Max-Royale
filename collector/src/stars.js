// Star levels of cards newer than the app's own list (STAR_MAX in index.html, 29 Dec 2026): the API
// doesn't say how many a card can have, so the most seen on top players' cards. Existing cards never
// get more (the user is sure), so this only does something in the first weeks of a new card: PER_RUN
// players' profiles every 6 hours, no matches read.
const LISTED = { 26: '0-65 67-69 72 74 77 80 83-85 87 93 95-97 99 101-103 106-108', 27: '0-10 12 13', 28: '0-18 23-26' };
const inApp = id => (LISTED[Math.floor(id / 1e6)] || '').split(' ').some(r => { const [a, b = a] = r.split('-').map(Number), n = id % 1e6; return r && n >= a && n <= b; });
export const STARS_FOR = 30 * 864e5, PER_RUN = 5;
const parse = json => { try { return JSON.parse(json || '{}'); } catch { return {}; } };

// { card id: [first in the catalog (ms), most stars seen, players seen with the card] }; null: nothing new
export function newCards(json, catalog, now) {
  const all = parse(json), late = catalog.filter(c => !inApp(c.id) && !all[c.id]);
  return late.length ? JSON.stringify({ ...all, ...Object.fromEntries(late.map(c => [c.id, [now, 0, 0]])) }) : null;
}
export const starsOpen = (json, now) => !!json && Object.values(parse(json)).some(x => now - x[0] < STARS_FOR);
export function countStars(json, players, now) {
  const all = parse(json);
  for (const p of players) for (const c of p?.cards || []) {
    const x = all[c.id];
    if (x && now - x[0] < STARS_FOR) { x[1] = Math.max(x[1], c.starLevel || 0); x[2]++; }
  }
  return JSON.stringify(all);
}
// What /stars serves: { cards: { id: most seen }, done: [ids no longer followed] }
export function starsServed(json, now) {
  const all = Object.entries(parse(json));
  return { cards: Object.fromEntries(all.map(([id, x]) => [id, x[1]])), done: all.filter(([, x]) => now - x[0] >= STARS_FOR && x[2] > 0).map(([id]) => +id) };
}
