// 意义引擎第八十六门 PLOS 官方检索目录草案核（CMD254·liudi-real-s2c6-1225）
// 侦察真抓:api.plos.org 官方 search API(无 key),q=title:climate;
// numFound 2672 为 title:climate 查询口径,样本为第一页三条,非全部
// PLOS 文章明细。PLOS 开放获取期刊文章域,与 arXiv 预印本、HAL
// 法国档案、EuropePMC/PubMed 生物医学文献不同域。样本只收
// doi/title/journal/publicationDate/articleType,作者/摘要不收;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:
// Frankfurter currencies 探针 HTTP 301、ChecklistBank dataset 探针
// HTTP 200 总数与 Catalogue of Life 同源未选、Openverse images
// 探针 HTTP 429 限速,不绕、不取钥匙。
export interface PlosSearchEntry {
  doi: string; title: string; journal: string;
  publicationDate: string; articleType: string;
}
export interface PlosSearchCatalogDraft {
  source: 'plos-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: PlosSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PLOS_SEARCH_ENDPOINT = 'https://api.plos.org/search?q=title:climate&rows=3&fl=id,title_display,journal,publication_date,article_type';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOI_RE = /^10\.1371\/[A-Za-z0-9.]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`plos-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parsePlosSearch(jsonText: string, limit = 3): { total: number; entries: PlosSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('plos-search json invalid'); }
  const response = rec(rec(root, 'root').response, 'response');
  const total = response.numFound;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('plos-search numFound invalid');
  const rows = response.docs;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('plos-search docs missing');
  const entries: PlosSearchEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'doc');
    if (typeof r.id !== 'string' || !DOI_RE.test(r.id)) throw new Error('plos-search doi invalid');
    if (typeof r.title_display !== 'string' || r.title_display.length === 0) throw new Error('plos-search title invalid');
    if (typeof r.journal !== 'string' || r.journal.length === 0) throw new Error('plos-search journal invalid');
    if (typeof r.publication_date !== 'string' || Number.isNaN(Date.parse(r.publication_date))) throw new Error('plos-search publicationDate invalid');
    if (typeof r.article_type !== 'string' || r.article_type.length === 0) throw new Error('plos-search articleType invalid');
    if (entries.length < limit) entries.push({ doi: r.id, title: r.title_display, journal: r.journal, publicationDate: r.publication_date, articleType: r.article_type });
  }
  return { total: total as number, entries };
}
export function verifyPlosSearchCatalogDraft(d: PlosSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'plos-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PLOS_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('title:climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.doi));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOI_RE.test(e.doi)) errors.push(`doi:${e.doi}`);
    if (!e.title) errors.push(`title:${e.doi}`);
    if (Number.isNaN(Date.parse(e.publicationDate))) errors.push(`publicationDate:${e.doi}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
