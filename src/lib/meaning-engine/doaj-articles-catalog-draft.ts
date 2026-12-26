// 意义引擎第五十五门 DOAJ 开放获取文章目录草案核（CMD254·liudi-real-s2bi-1225）
// 侦察真抓:DOAJ 官方 API(无 key),search/articles/title:climate?page=1&pageSize=3;
// total=60686 为该查询口径命中总数,样本为第一页三条,非全部 DOAJ 文章明细。
// 开放获取期刊文章索引域,与 arXiv 预印本、Crossref DOI 元数据、Europe PMC 生物医学不同域。
// 样本只收 id/title/year/journalTitle/doi,不收作者与摘要;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选 Semantic Scholar 探针 HTTP 429 留痕不绕、不取钥匙。
export interface DoajArticleEntry {
  id: string; title: string; year: number; journalTitle: string; doi: string | null;
}
export interface DoajArticlesCatalogDraft {
  source: 'doaj-articles'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DoajArticleEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DOAJ_ARTICLES_ENDPOINT = 'https://doaj.org/api/search/articles/title%3Aclimate?page=1&pageSize=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[0-9a-f]{32}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`doaj-articles ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`doaj-articles ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`doaj-articles ${w} invalid`);
  return v;
}
export function parseDoajArticles(jsonText: string, limit = 3): { total: number; entries: DoajArticleEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('doaj-articles json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('doaj-articles entries missing');
  const total = num(r.total, 'total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('doaj-articles total invalid');
  const entries: DoajArticleEntry[] = [];
  for (const raw of r.results) {
    const d = rec(raw, 'result');
    const id = str(d.id, 'id');
    if (!ID_RE.test(id)) throw new Error(`doaj-articles id invalid: ${id}`);
    const bib = rec(d.bibjson, 'bibjson');
    const year = Number(str(bib.year, 'year'));
    if (!Number.isInteger(year) || year <= 0) throw new Error(`doaj-articles year invalid: ${id}`);
    const journal = rec(bib.journal, 'journal');
    let doi: string | null = null;
    if (Array.isArray(bib.identifier)) {
      for (const rawId of bib.identifier) {
        const ident = rec(rawId, 'identifier');
        if (ident.type === 'doi') doi = str(ident.id, 'doi');
      }
    }
    if (entries.length < limit) {
      entries.push({ id, title: str(bib.title, 'title'), year, journalTitle: str(journal.title, 'journal.title'), doi });
    }
  }
  return { total, entries };
}
export function verifyDoajArticlesCatalogDraft(d: DoajArticlesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'doaj-articles') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DOAJ_ARTICLES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('search/articles query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!Number.isInteger(e.year) || e.year <= 0) errors.push(`year:${e.id}`);
    if (!e.journalTitle) errors.push(`journalTitle:${e.id}`);
    if (e.doi !== null && !e.doi.startsWith('10.')) errors.push(`doi:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
