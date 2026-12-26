// 意义引擎第八十一门 HAL 法国开放研究档案检索目录草案核（CMD254·liudi-real-s3c0-1225）
// 侦察真抓:api.archives-ouvertes.fr 官方 search API(无 key),
// q=climate;numFound 82608 为 q=climate 查询口径(numFoundExact=true),
// 样本为第一页三条,非全部 HAL 文献明细。法国开放研究档案域,与
// arXiv 预印本、EuropePMC/PubMed 生物医学文献、Zenodo 记录不同域。
// 样本只收 docId/title/docType/producedYear,作者/摘要不收;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:Maven
// Central 搜索探针 HTTP 200、NuGet 搜索探针 HTTP 200 均未选(软件
// 注册表域已有 npm/crates.io),不绕、不取钥匙。
export interface HalSearchEntry {
  docId: string; title: string; docType: string; producedYear: number;
}
export interface HalSearchCatalogDraft {
  source: 'hal-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: HalSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HAL_SEARCH_ENDPOINT = 'https://api.archives-ouvertes.fr/search/?q=climate&rows=3&fl=docid,title_s,producedDateY_i,docType_s&wt=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOCID_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`hal-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseHalSearch(jsonText: string, limit = 3): { total: number; entries: HalSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hal-search json invalid'); }
  const response = rec(rec(root, 'root').response, 'response');
  const total = response.numFound;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('hal-search numFound invalid');
  if (response.numFoundExact !== true) throw new Error('hal-search numFoundExact invalid');
  const rows = response.docs;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('hal-search docs missing');
  const entries: HalSearchEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'doc');
    if (typeof r.docid !== 'string' || !DOCID_RE.test(r.docid)) throw new Error('hal-search docid invalid');
    if (!Array.isArray(r.title_s) || typeof r.title_s[0] !== 'string' || r.title_s[0].length === 0) throw new Error('hal-search title invalid');
    if (typeof r.docType_s !== 'string' || r.docType_s.length === 0) throw new Error('hal-search docType invalid');
    if (!Number.isInteger(r.producedDateY_i)) throw new Error('hal-search producedYear invalid');
    if (entries.length < limit) entries.push({ docId: r.docid, title: r.title_s[0], docType: r.docType_s, producedYear: r.producedDateY_i as number });
  }
  return { total: total as number, entries };
}
export function verifyHalSearchCatalogDraft(d: HalSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hal-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HAL_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('q=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.docId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOCID_RE.test(e.docId)) errors.push(`docId:${e.docId}`);
    if (!e.title) errors.push(`title:${e.docId}`);
    if (!Number.isInteger(e.producedYear)) errors.push(`producedYear:${e.docId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
