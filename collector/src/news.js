// Clash Royale news and balance changes from Supercell's own site: the blog's post
// list, its balance posts (card, nerf / buff / rework, the changed values — the
// commentary stays on their site, the app links to it) and the support site's
// "What's New?" pages. Both sites allow it (supercell.com/robots.txt).
const SITE = 'https://supercell.com', BLOG = SITE + '/en/games/clashroyale/blog/';
const SUPPORT = 'https://support.supercell.com', SUPPORT_GAME = SUPPORT + '/clash-royale/en/game/index.html';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAY = 864e5;

const clean = s => String(s || '').replace(/[\u00a0\s]+/g, ' ').trim();
async function page(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news reader)' } });
  if (!res.ok) throw new Error(`news ${res.status} for ${url}`);
  return res.text();
}
// The page's data, as its framework embeds it (JSON)
function pageProps(html) {
  const a = html.indexOf('id="__NEXT_DATA__"'), i = html.indexOf('>', a) + 1, j = html.indexOf('</script>', i);
  if (a < 0 || j < 0) throw new Error('news: the page has no data');
  return JSON.parse(html.slice(i, j)).props.pageProps;
}
const onHost = (url, host) => { try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === host || u.hostname.endsWith('.' + host)); } catch (e) { return false; } };

// A page of the post list: [{ t, title, url, img }], newest first
export function parsePosts(html) {
  return (pageProps(html).articles || []).map(a => {
    const url = new URL(String(a.linkUrl).replace(/\/?$/, '/'), SITE).href, img = a.thumbnail?.imgUrl || '';
    return { t: Date.parse(a.publishDate) || 0, title: clean(a.title), url, img: onHost(img, 'supercell.com') ? img : null };
  }).filter(p => p.title && p.t && onHost(p.url, 'supercell.com'));
}
export const isBalancePost = p => /balance/i.test(p.title) && !/merge tactics/i.test(p.title);

// "What's new?" on the support site's Gameplay page: [{ title, url }]
export function parseGuides(html) {
  const a = html.indexOf('_pageContent_'), i = html.indexOf('articles: [', a), j = html.indexOf(']', i);
  if (a < 0 || i < 0 || !/new/i.test(html.slice(a, i))) return [];
  const str = s => { try { return clean(JSON.parse(`"${s}"`)); } catch (e) { return ''; } };
  return [...html.slice(i, j).matchAll(/title: "([^"]*)",\s*url: "([^"]*)"/g)]
    .map(m => ({ title: str(m[1]), url: new URL(str(m[2]), SUPPORT).href })).filter(g => g.title && onHost(g.url, 'supercell.com')).slice(0, 6);
}

const text = n => n?.nodeType === 'text' ? n.value || '' : (n?.content || []).map(text).join('');
const kindOf = s => /bug ?fix/i.test(s) ? 'fix' : /rework/i.test(s) ? 'rework' : /nerf/i.test(s) ? 'nerf' : /buff/i.test(s) ? 'buff' : '';
// "Balance Update – December 16th" or just "January 12th": 09:00 UTC that day, in the year nearest to the post's date
function updateDate(s, posted) {
  const m = /^(?:balance (?:update|changes)\b.*?\b)?([a-z]+) (\d{1,2})(?:st|nd|rd|th)?$/i.exec(s), mo = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  if (mo < 0) return null;
  const y = new Date(posted).getUTCFullYear();
  return [y - 1, y, y + 1].map(v => Date.UTC(v, mo, +m[2], 9)).reduce((a, b) => Math.abs(b - posted) < Math.abs(a - posted) ? b : a);
}
const linesOf = nodes => nodes.flatMap(n => text(n).split('\n')).map(l => clean(l.replace(/\s*(?:->|→)\s*/g, ' → '))).filter(l => l && l.length <= 140);

// A balance post: [{ at, url, cards: [[card name, kind, [changes]]] }], newest update
// first. One post can hold several updates: later ones are added on top of it.
export function parseBalance(html, post) {
  const updates = [];
  let cur = null, kind = '', group = '';
  const open = at => { cur = { at, url: post.url, cards: [] }; updates.push(cur); };
  const heading = s => {
    s = clean(s);
    if (!s) return false;
    const at = updateDate(s, post.t);
    if (at) { open(at); kind = ''; group = ''; return true; }
    return false;
  };
  const section = s => { s = clean(s); if (s) { kind = kindOf(s); group = clean(s.replace(/[^\p{L}\p{N} &,.'’-]/gu, '')); } };
  const add = (name, lines) => {
    name = clean(name);
    if (!name || !lines.length) return;
    if (!cur) open(Math.floor(post.t / DAY) * DAY + 9 * 36e5);
    cur.cards.push([name, kind, lines]);
  };
  for (const b of pageProps(html).bodyCollection || []) {
    if (b.__typename === 'FeatureBlock') { add(b.title, linesOf(b.featureText?.json?.content || [])); continue; }
    if (b.__typename !== 'TextBlock') continue;
    if (b.title && !heading(b.title)) section(b.title);
    let list = null;  // a list of cards the values under it are for ("Spirit Nerfs")
    for (const n of b.text?.json?.content || []) {
      const s = clean(text(n));
      if (!s || heading(s)) continue;
      if (/^heading/.test(n.nodeType)) { section(s); continue; }
      if (/list$/.test(n.nodeType)) { const items = (n.content || []).map(x => clean(text(x))); if (items.every(x => x && x.length <= 30)) list = items; continue; }
      const lines = linesOf([n]).filter(l => /→/.test(l));
      if (lines.length) for (const name of list || [group]) add(name, lines);
    }
  }
  return updates.filter(u => u.cards.length);
}

// One run does one thing, to stay inside the Worker's CPU limit: the lists (newest
// posts, one older list page until LIST_PAGES, the "What's New?" pages), then per run
// one balance post — the newest each round (updates are added to it), older ones once.
// `more`: this round isn't done yet
const LIST_PAGES = 16, KEEP_POSTS = 40;
export async function readNews(old) {
  const news = { posts: [], guides: [], balance: [], read: [], pages: 0, todo: [], ...old };
  const p = news.todo[0] && news.posts.find(x => x.url === news.todo[0]);
  if (p) {
    const ups = parseBalance(await page(p.url), p);
    // A post that suddenly reads empty keeps what was read before
    if (ups.length) news.balance = news.balance.filter(u => u.url !== p.url).concat(ups).sort((a, b) => b.at - a.at);
    news.todo = news.todo.slice(1);
    if (!news.read.includes(p.url)) news.read = [...news.read, p.url];
    return { news, more: news.todo.length > 0 || news.pages < LIST_PAGES };
  }
  const older = news.pages && news.pages < LIST_PAGES;
  const [list, more, support] = await Promise.all([page(BLOG), older ? page(`${BLOG}page/${news.pages + 1}/`) : null, older ? '' : page(SUPPORT_GAME).catch(() => '')]);
  const posts = new Map(news.posts.map(x => [x.url, x]));
  for (const x of [...parsePosts(list), ...(more ? parsePosts(more) : [])]) posts.set(x.url, x);
  if (news.pages < LIST_PAGES) news.pages++;
  const guides = parseGuides(support);
  if (guides.length) news.guides = guides;
  // Older posts are dropped, except balance posts (so they aren't read again)
  news.posts = [...posts.values()].sort((a, b) => b.t - a.t).filter((x, i) => i < KEEP_POSTS || isBalancePost(x));
  news.todo = news.posts.filter(isBalancePost).filter((x, i) => (!i && !older) || !news.read.includes(x.url)).map(x => x.url);
  return { news, more: news.todo.length > 0 || news.pages < LIST_PAGES };
}
