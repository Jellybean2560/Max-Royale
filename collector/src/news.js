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
// Season and update posts: only their "Bug Fixes" part is read
export const isSeasonPost = p => /^new season\b|\bupdate\b/i.test(p.title) && !/merge tactics|requirements/i.test(p.title) && !isBalancePost(p);

// "What's new?" on the support site's Gameplay page: [{ title, url }]
export function parseGuides(html) {
  const a = html.indexOf('_pageContent_'), i = html.indexOf('articles: [', a), j = html.indexOf(']', i);
  if (a < 0 || i < 0 || !/new/i.test(html.slice(a, i))) return [];
  const str = s => { try { return clean(JSON.parse(`"${s}"`)); } catch (e) { return ''; } };
  return [...html.slice(i, j).matchAll(/title: "([^"]*)",\s*url: "([^"]*)"/g)]
    .map(m => ({ title: str(m[1]), url: new URL(str(m[2]), SUPPORT).href })).filter(g => g.title && onHost(g.url, 'supercell.com')).slice(0, 6);
}

const text = n => n?.nodeType === 'text' ? n.value || '' : (n?.content || []).map(text).join('');
const kindOf = s => /bug ?fix/i.test(s) ? 'fix' : /rework/i.test(s) ? 'rework' : /nerf|damage reduction/i.test(s) ? 'nerf' : /buff/i.test(s) ? 'buff' : '';
// "Balance Update – December 16th" or just "January 12th": 09:00 UTC that day, in the year nearest to the post's date
function updateDate(s, posted) {
  const m = /^(?:balance (?:update|changes)\b.*?\b)?([a-z]+) (\d{1,2})(?:st|nd|rd|th)?$/i.exec(s), mo = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  if (mo < 0) return null;
  const y = new Date(posted).getUTCFullYear();
  return [y - 1, y, y + 1].map(v => Date.UTC(v, mo, +m[2], 9)).reduce((a, b) => Math.abs(b - posted) < Math.abs(a - posted) ? b : a);
}
const linesOf = nodes => nodes.flatMap(n => text(n).split('\n')).map(l => clean(l.replace(/\s*(?:->|→)\s*/g, ' → '))).filter(l => l && l.length <= 140);

// Bug fixes are sentences, and Supercell's text stays on their site: only which cards
// they are about is kept. Those are the ones named before the verb, else the first one.
export const FIX_LINE = 'Bug fix';
export function fixedCards(s, names) {
  if (/merge tactics|c\.h\.a\.o\.s|modifier|mega draft|info page|stats? page|crashes/i.test(s)) return [];
  s = s.replace(/’/g, "'");
  const find = t => {
    const out = [];
    for (const n of names) {  // longest first, so Goblin Giant isn't also Giant
      const re = new RegExp(`(?:\\b(hero|evolved) )?\\b${n.replace(/[^A-Za-z0-9 ]/g, '\\$&').replace(/s$/, 's?')}(?![A-Za-z])( evolution)?`, 'gi');
      t = t.replace(re, (m, a, b, i) => { out.push([i, /hero/i.test(a) ? `Hero ${n}` : a || b ? `${n} Evolution` : n]); return '#'.repeat(m.length); });
    }
    return [...new Set(out.sort((a, b) => a[0] - b[0]).map(x => x[1]))];
  };
  const verb = s.search(/\b(no longer|now|will|can|could|is|are|was|would|has|have|do|does|deals?)\b/i);
  const subject = verb > 0 ? find(s.slice(0, verb)) : [];
  return subject.length ? subject : find(s).slice(0, 1);
}

// A balance post: [{ at, url, cards: [[card name, kind, [changes]]] }], newest update
// first. One post can hold several updates: later ones are added on top of it.
export function parseBalance(html, post, names = []) {
  const season = isSeasonPost(post);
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
    if (lines[0] === FIX_LINE && cur.cards.some(c => c[0] === name && c[1] === 'fix')) return;
    cur.cards.push([name, kind || (/^heroes & champions$/i.test(name) ? 'rework' : ''), lines]);
  };
  for (const b of pageProps(html).bodyCollection || []) {
    if (b.__typename === 'FeatureBlock') { if (!season) add(b.title, linesOf(b.featureText?.json?.content || [])); continue; }
    if (b.__typename !== 'TextBlock') continue;
    if (b.title && (season || !heading(b.title))) section(b.title);
    let list = null;  // a list of cards the values under it are for ("Spirit Nerfs")
    for (const n of b.text?.json?.content || []) {
      const s = clean(text(n));
      if (!s) continue;
      if (season) {  // "September 3 – 13:00 UTC" above the fixes of that day
        const day = kind === 'fix' && /^([a-z]+ \d{1,2}) – \d\d:\d\d UTC$/i.exec(s), at = day && updateDate(day[1], post.t);
        if (at) { cur = updates.find(u => u.at === at) || (open(at), cur); continue; }
        if (/^heading/.test(n.nodeType)) section(s);
        else if (kind === 'fix' && /list$/.test(n.nodeType)) for (const x of n.content || []) for (const c of fixedCards(clean(text(x)), names)) add(c, [FIX_LINE]);
        continue;
      }
      if (heading(s)) continue;
      if (/^heading/.test(n.nodeType)) { section(s); continue; }
      if (/list$/.test(n.nodeType)) { 
        const items = (n.content || []).map(x => clean(text(x)).replace(/\s*(?:->|→)\s*/g, ' → '));
        // "Arrows: 93 → 75 (-19%)" under "Crown Tower Damage Reduction for Spells"
        const own = items.map(x => /^([^:→]{2,30}): (.+ → .+)$/.exec(x));
        const what = /crown tower damage/i.exec(group)?.[0];
        if (what && own.length && own.every(Boolean)) { for (const m of own) add(m[1], [`${what}: ${m[2]}`]); continue; }
        if (kind === 'fix') { for (const x of items) for (const c of fixedCards(x, names)) add(c, [FIX_LINE]); continue; }
        if (items.every(x => x && x.length <= 30)) list = items;
        continue;
      }
      const lines = linesOf([n]).filter(l => /→/.test(l));
      if (lines.length) for (const name of list || [group]) add(name, lines);
    }
  }
  return updates.filter(u => u.cards.length);
}

// One run does one thing, to stay inside the Worker's CPU limit: the lists (newest
// posts, one older list page until LIST_PAGES, the "What's New?" pages), then per run
// one post — the newest balance and season post each round (they get additions), older ones once.
// `more`: this round isn't done yet
export const NEWS_V = '2';  // raised when the reader gets better: every post is read again
const LIST_PAGES = 16, KEEP_POSTS = 40;
export async function readNews(old, cardNames) {
  const news = { posts: [], guides: [], balance: [], read: [], pages: 0, todo: [], ...old };
  if (news.v !== NEWS_V) Object.assign(news, { v: NEWS_V, read: [], todo: [] });
  const p = news.todo[0] && news.posts.find(x => x.url === news.todo[0]);
  if (p) {
    const ups = parseBalance(await page(p.url), p, await cardNames());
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
  const newest = [isBalancePost, isSeasonPost].map(f => news.posts.find(f));
  news.todo = news.posts.filter(x => isBalancePost(x) || isSeasonPost(x)).filter(x => (newest.includes(x) && !older) || !news.read.includes(x.url)).map(x => x.url);
  return { news, more: news.todo.length > 0 || news.pages < LIST_PAGES };
}
