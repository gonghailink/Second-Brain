// 聚合搜索样机（本地纯逻辑，未接总线/未部署/不真抓取/sellable=0）
// 定版：搜索走国际化路线，国内搜索引擎及国内相关全剔（James 2026-12-13）；
// 链接层与抓取层分离——链接层只聚合链接+来源标签，抓取层未通 facade_ready=false，
// 抓取请求一律拒，不冒充已抓正文。
export const ENGINES = [
  { id: 'google', region: 'international', weight: 1.0 },
  { id: 'bing', region: 'international', weight: 0.9 },
  { id: 'duckduckgo', region: 'international', weight: 0.85 },
  { id: 'brave', region: 'international', weight: 0.85 },
  { id: 'exa', region: 'international', weight: 0.9 },
  { id: 'firecrawl', region: 'international', weight: 0.8 },
];
// 国内引擎硬拒名单（id 与域名两面，命中即拒，不降级不静默剔除冒充）
export const BANNED_IDS = ['baidu', 'sogou', '360search', 'so360', 'shenma', 'sm', 'toutiao', 'weixin', 'zhihu', 'bilibili', 'xiaohongshu'];
export const BANNED_DOMAINS = ['baidu.com', 'sogou.com', 'so.com', 'sm.cn', 'toutiao.com', 'weixin.qq.com', 'zhihu.com', 'bilibili.com', 'xiaohongshu.com'];
export const FACADE_READY = false; // 抓取层未通，链接层先行

const hostOf = (url) => { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; } };
export function isBannedEngine(id) { return BANNED_IDS.includes(String(id ?? '').toLowerCase()); }
export function isBannedDomain(url) {
  const h = hostOf(url); if (!h) return false;
  return BANNED_DOMAINS.some(d => h === d || h.endsWith('.' + d));
}
export function registerEngine(entry) {
  if (!entry?.id) return { ok: false, reason: 'missing_id' };
  if (isBannedEngine(entry.id)) return { ok: false, reason: 'domestic_engine_banned', id: entry.id };
  if (entry.region !== 'international') return { ok: false, reason: 'region_not_international', id: entry.id };
  if (ENGINES.some(e => e.id === entry.id)) return { ok: false, reason: 'duplicate_engine', id: entry.id };
  return { ok: true, engine: { id: entry.id, region: 'international', weight: entry.weight ?? 0.8 } };
}
// 查询计划：点名国内引擎整单硬拒；未登记引擎点名拒；空查询拒
export function planQuery(query, engineIds = ENGINES.map(e => e.id)) {
  if (!query || !String(query).trim()) return { ok: false, reason: 'empty_query' };
  const banned = engineIds.filter(isBannedEngine);
  if (banned.length) return { ok: false, reason: 'domestic_engine_banned', banned };
  const unknown = engineIds.filter(id => !ENGINES.some(e => e.id === id));
  if (unknown.length) return { ok: false, reason: 'unknown_engine', unknown };
  return { ok: true, query: String(query).trim(), engines: engineIds, layer: 'link', facade_ready: FACADE_READY };
}
export function canonicalUrl(url) {
  try {
    const u = new URL(url);
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (/^utm_|^(fbclid|gclid|ref)$/.test(k)) u.searchParams.delete(k);
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
    return u.toString();
  } catch { return null; }
}
// 链接层聚合：去重（规范URL）、跨引擎同链接合并来源、加权排序、来源标签必填；
// 国内域名结果硬剔并计数；无URL/无标题剔除；结果 fetched=false/content=null（未抓正文）
export function aggregateLinkLayer(groups = [], cfg = {}) {
  const byKey = new Map(); let droppedBanned = 0, droppedInvalid = 0;
  for (const g of groups) {
    if (isBannedEngine(g.engine)) return { ok: false, reason: 'domestic_engine_banned', banned: [g.engine] };
    const eng = ENGINES.find(e => e.id === g.engine);
    if (!eng) return { ok: false, reason: 'unknown_engine', unknown: [g.engine] };
    for (const h of g.hits ?? []) {
      if (!h?.url || !h?.title) { droppedInvalid++; continue; }
      if (isBannedDomain(h.url)) { droppedBanned++; continue; }
      const key = canonicalUrl(h.url);
      if (!key) { droppedInvalid++; continue; }
      const score = +(((h.score ?? 0) * (cfg.weights?.[g.engine] ?? eng.weight))).toFixed(4);
      const cur = byKey.get(key);
      if (cur) {
        if (!cur.sources.includes(g.engine)) cur.sources.push(g.engine);
        cur.score = +(cur.score + score).toFixed(4);
      } else {
        byKey.set(key, { url: key, title: h.title, snippet: h.snippet ?? null, lang: h.lang ?? null,
          sources: [g.engine], layer: 'link', fetched: false, content: null, score });
      }
    }
  }
  const hits = [...byKey.values()].sort((a, b) => b.score - a.score);
  return { ok: true, layer: 'link', facade_ready: FACADE_READY, hits, droppedBanned, droppedInvalid };
}
// 抓取层：未通，任何抓取请求拒（不真抓取、不冒充正文）
export function fetchContent(url) {
  if (isBannedDomain(url)) return { ok: false, reason: 'domestic_domain_banned', facade_ready: FACADE_READY };
  return { ok: false, reason: 'fetch_layer_not_connected', facade_ready: FACADE_READY, url: url ?? null };
}
export function status() {
  return { engines: ENGINES.length, region: 'international_only', bannedIds: BANNED_IDS.length,
    linkLayer: 'proto', fetchLayer: 'not_connected', facade_ready: FACADE_READY, sellable: 0 };
}
function selftest() {
  let pass = 0, fail = 0; const ck = (c, n) => { c ? pass++ : (fail++, console.error('FAIL', n)); };
  const st = status();
  ck(st.engines === 6 && st.facade_ready === false && st.sellable === 0, 'status_intl_only_facade_false');
  ck(planQuery('chip controls', ['google', 'baidu']).ok === false, 'plan_domestic_hard_reject');
  ck(planQuery('chip controls', ['sogou']).reason === 'domestic_engine_banned', 'plan_sogou_banned');
  ck(planQuery('x', ['nope']).reason === 'unknown_engine', 'plan_unknown_reject');
  ck(planQuery('  ').ok === false, 'plan_empty_reject');
  ck(planQuery('chip controls').ok && planQuery('chip controls').layer === 'link', 'plan_link_layer');
  ck(registerEngine({ id: 'baidu', region: 'international' }).ok === false, 'register_domestic_reject');
  ck(registerEngine({ id: 'yandex', region: 'domestic' }).ok === false, 'register_region_reject');
  ck(registerEngine({ id: 'mojeek', region: 'international' }).ok === true, 'register_intl_ok');
  ck(canonicalUrl('https://www.Example.com/a/?utm_source=x&id=1#frag') === 'https://example.com/a?id=1', 'canonical_strip_utm_www');
  const agg = aggregateLinkLayer([
    { engine: 'google', hits: [
      { url: 'https://www.example.com/a?utm_medium=m', title: 'A', score: 10, lang: 'en' },
      { url: 'https://baidu.com/x', title: '国内', score: 99 },
      { url: '', title: 'no url', score: 5 },
    ] },
    { engine: 'bing', hits: [
      { url: 'https://example.com/a', title: 'A dup', score: 10 },
      { url: 'https://other.org/b', title: 'B', score: 8 },
    ] },
  ]);
  ck(agg.ok && agg.hits.length === 2, 'agg_dedup_two');
  ck(agg.hits[0].url === 'https://example.com/a' && agg.hits[0].sources.join(',') === 'google,bing', 'agg_sources_merged');
  ck(agg.hits[0].score === 19, 'agg_weighted_score'); // 10*1.0 + 10*0.9
  ck(agg.droppedBanned === 1 && agg.droppedInvalid === 1, 'agg_dropped_counts');
  ck(agg.hits.every(h => h.layer === 'link' && h.fetched === false && h.content === null), 'agg_link_only_not_fetched');
  ck(aggregateLinkLayer([{ engine: 'baidu', hits: [] }]).ok === false, 'agg_domestic_group_reject');
  ck(fetchContent('https://example.com/a').reason === 'fetch_layer_not_connected', 'fetch_refused_facade_false');
  ck(fetchContent('https://www.baidu.com/x').reason === 'domestic_domain_banned', 'fetch_domestic_banned');
  console.log(`selftest ok pass=${pass} fail=${fail} engines=6 facade_ready=false sellable=0`);
  if (fail) process.exit(1);
}
if (process.argv.includes('--selftest')) selftest();
else console.log(JSON.stringify(status()));
