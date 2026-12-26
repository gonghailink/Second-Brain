// 意义引擎第八十九门 Hacker News 官方检索目录草案核（CMD254·liudi-real-s2d0-1225）
// 侦察真抓:hn.algolia.com 官方 HN Search API(无 key),query=climate;
// nbHits 132314 为 query=climate 查询口径,样本为第一页三条,非全部
// HN 帖子明细。科技新闻讨论检索域,与 GitHub 仓库、Wikipedia 检索、
// Wikimedia 浏览量不同域。样本只收 objectID/title/points/numComments/
// createdAt,作者/url/正文不收;许可未核、商用不假设,送判/八维/真读
// 恒 pending。候选留痕:CourtListener search 探针 HTTP 401、Launch
// Library launch 探针 HTTP 429 限速、StackExchange search 探针
// HTTP 400,不绕、不取钥匙。
export interface HnAlgoliaSearchEntry {
  objectID: string; title: string; points: number;
  numComments: number; createdAt: string;
}
export interface HnAlgoliaSearchCatalogDraft {
  source: 'hn-algolia-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: HnAlgoliaSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HN_ALGOLIA_SEARCH_ENDPOINT = 'https://hn.algolia.com/api/v1/search?query=climate&hitsPerPage=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const OBJECT_ID_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`hn-algolia-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseHnAlgoliaSearch(jsonText: string, limit = 3): { total: number; entries: HnAlgoliaSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hn-algolia-search json invalid'); }
  const r = rec(root, 'root');
  const total = r.nbHits;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('hn-algolia-search nbHits invalid');
  const rows = r.hits;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('hn-algolia-search hits missing');
  const entries: HnAlgoliaSearchEntry[] = [];
  for (const raw of rows) {
    const h = rec(raw, 'hit');
    if (typeof h.objectID !== 'string' || !OBJECT_ID_RE.test(h.objectID)) throw new Error('hn-algolia-search objectID invalid');
    if (typeof h.title !== 'string' || h.title.length === 0) throw new Error('hn-algolia-search title invalid');
    if (!Number.isInteger(h.points) || (h.points as number) < 0) throw new Error('hn-algolia-search points invalid');
    if (!Number.isInteger(h.num_comments) || (h.num_comments as number) < 0) throw new Error('hn-algolia-search numComments invalid');
    if (typeof h.created_at !== 'string' || Number.isNaN(Date.parse(h.created_at))) throw new Error('hn-algolia-search createdAt invalid');
    if (entries.length < limit) entries.push({ objectID: h.objectID, title: h.title, points: h.points as number, numComments: h.num_comments as number, createdAt: h.created_at });
  }
  return { total: total as number, entries };
}
export function verifyHnAlgoliaSearchCatalogDraft(d: HnAlgoliaSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hn-algolia-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HN_ALGOLIA_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('query=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.objectID));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!OBJECT_ID_RE.test(e.objectID)) errors.push(`objectID:${e.objectID}`);
    if (!e.title) errors.push(`title:${e.objectID}`);
    if (!Number.isInteger(e.points) || e.points < 0) errors.push(`points:${e.objectID}`);
    if (!Number.isInteger(e.numComments) || e.numComments < 0) errors.push(`numComments:${e.objectID}`);
    if (Number.isNaN(Date.parse(e.createdAt))) errors.push(`createdAt:${e.objectID}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
