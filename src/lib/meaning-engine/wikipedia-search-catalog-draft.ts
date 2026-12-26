// 意义引擎第七十三门 Wikipedia 条目搜索目录草案核（CMD254·liudi-real-s6c7-1225）
// 侦察真抓:en.wikipedia.org 官方 MediaWiki API(无 key),list=search srsearch=climate;
// totalhits 176726 为 srsearch=climate 查询口径,样本为第一页三条,非全部条目明细。
// 百科条目搜索域,与 Wikidata 结构化数据、Wikimedia Pageviews 分析不同域。
// 样本只收 pageid/title/size/wordcount/timestamp,不收 snippet 正文;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:OpenAlex
// 探针 HTTP 429、NYC Open Data catalog 探针 HTTP 200 未选(Socrata 近 CDC),
// SpaceX API 探针连接失败,留痕不绕、不取钥匙。
export interface WikipediaSearchEntry {
  pageid: number; title: string; size: number; wordcount: number; timestamp: string;
}
export interface WikipediaSearchCatalogDraft {
  source: 'wikipedia-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: WikipediaSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WIKIPEDIA_SEARCH_ENDPOINT = 'https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=climate&srlimit=3&format=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const TS_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`wikipedia-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseWikipediaSearch(jsonText: string, limit = 3): { total: number; entries: WikipediaSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('wikipedia-search json invalid'); }
  const query = rec(rec(root, 'root').query, 'query');
  const total = rec(query.searchinfo, 'searchinfo').totalhits;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('wikipedia-search totalhits invalid');
  const rows = query.search;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('wikipedia-search entries missing');
  const entries: WikipediaSearchEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'entry');
    if (typeof r.pageid !== 'number' || !Number.isInteger(r.pageid) || r.pageid <= 0) throw new Error('wikipedia-search pageid invalid');
    if (typeof r.title !== 'string' || r.title.length === 0) throw new Error('wikipedia-search title invalid');
    if (typeof r.size !== 'number' || r.size < 0) throw new Error(`wikipedia-search size invalid: ${r.title}`);
    if (typeof r.wordcount !== 'number' || r.wordcount < 0) throw new Error(`wikipedia-search wordcount invalid: ${r.title}`);
    if (typeof r.timestamp !== 'string' || !TS_RE.test(r.timestamp)) throw new Error(`wikipedia-search timestamp invalid: ${r.title}`);
    if (entries.length < limit) entries.push({ pageid: r.pageid, title: r.title, size: r.size, wordcount: r.wordcount, timestamp: r.timestamp });
  }
  return { total, entries };
}
export function verifyWikipediaSearchCatalogDraft(d: WikipediaSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'wikipedia-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WIKIPEDIA_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('srsearch=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.pageid));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.pageid) || e.pageid <= 0) errors.push(`pageid:${e.pageid}`);
    if (!e.title) errors.push(`title:${e.pageid}`);
    if (!(e.size >= 0)) errors.push(`size:${e.pageid}`);
    if (!(e.wordcount >= 0)) errors.push(`wordcount:${e.pageid}`);
    if (!TS_RE.test(e.timestamp)) errors.push(`timestamp:${e.pageid}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
