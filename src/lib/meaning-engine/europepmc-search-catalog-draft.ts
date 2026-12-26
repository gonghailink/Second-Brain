// 意义引擎第一百三十九门 Europe PMC 文献检索目录草案核
// (CMD254·liudi-real-s3j7-1225)
// 侦察真抓:Europe PMC REST search(EBI 官方,无 key),
// query=CRISPR pageSize=3 resultType=core;hitCount=247297
// 为该查询口径总数,非 Europe PMC 全集已明标。生物医学
// 文献检索域,与 PubMed esearch、Crossref works 不同源
// 不同域。样本只收 id/source/pmid/doi/title/pubYear/
// journalTitle/isOpenAccess,不收 abstractText/作者单位
// 明细;许可未核、商用不假设,送判/八维/真读恒 pending,
// 不绕、不取钥匙。
export interface EuropepmcSearchEntry {
  id: string; source: string; pmid: string | null; doi: string | null;
  title: string; pubYear: number | null; journalTitle: string | null;
  isOpenAccess: string | null;
}
export interface EuropepmcSearchCatalogDraft {
  source: 'europepmc-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: EuropepmcSearchEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EUROPEPMC_SEARCH_ENDPOINT =
  'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`europepmc-search ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`europepmc-search ${w} invalid`);
  return v;
}
function optStr(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}
export function parseEuropepmcSearch(jsonText: string, limit = 3): { total: number; entries: EuropepmcSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('europepmc-search json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.hitCount) || (r.hitCount as number) < 0) throw new Error('europepmc-search hitCount invalid');
  const list = rec(r.resultList, 'resultList').result;
  if (!Array.isArray(list) || list.length === 0) throw new Error('europepmc-search result empty');
  const entries: EuropepmcSearchEntry[] = [];
  for (const item of list) {
    const e = rec(item, 'entry');
    const year = e.pubYear === undefined || e.pubYear === null ? null : Number(e.pubYear);
    if (year !== null && !Number.isInteger(year)) throw new Error('europepmc-search pubYear invalid');
    const journal = (rec(e.journalInfo ?? {}, 'journalInfo').journal ?? {}) as Record<string, unknown>;
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'), source: str(e.source, 'source'),
      pmid: optStr(e.pmid), doi: optStr(e.doi),
      title: str(e.title, 'title'), pubYear: year,
      journalTitle: optStr(journal.title), isOpenAccess: optStr(e.isOpenAccess),
    });
  }
  return { total: r.hitCount as number, entries };
}
export function verifyEuropepmcSearchCatalogDraft(d: EuropepmcSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'europepmc-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EUROPEPMC_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.query !== 'CRISPR') errors.push('query');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('hitCount')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.source || !e.title) errors.push(`identity:${e.id}`);
    if (e.pubYear !== null && !Number.isInteger(e.pubYear)) errors.push(`pubYear:${e.id}`);
    if ('abstractText' in e || 'authorList' in e || 'authorString' in e) errors.push(`extra-detail:${e.id}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
