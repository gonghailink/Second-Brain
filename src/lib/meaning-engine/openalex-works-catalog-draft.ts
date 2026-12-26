// 意义引擎第二百零八门 OpenAlex 作品目录
// 草案核(CMD254·liudi-real-s2m75-1225)
// 侦察真抓:OpenAlex API(无 key)
// works?per-page=3&select=id,title,publication_year
// meta.count=301454250 为接口给的作品总数口径,
// per-page=3 是查询量,样本前三非全部明细。
// 学术作品目录域,与既有 crossref-works、
// europepmc-search、pubmed-esearch、openaire-publications、
// datacite-dois、zenodo-records 等不同源,
// 已查实盘 201 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 id/title/publicationYear,
// 不收 authorships/abstract 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface OpenalexWorksEntry {
  id: string;
  title: string;
  publicationYear: number;
}
export interface OpenalexWorksCatalogDraft {
  source: 'openalex-works'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: OpenalexWorksEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENALEX_WORKS_ENDPOINT = 'https://api.openalex.org/works?per-page=3&select=id,title,publication_year';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseOpenalexWorks(payload: unknown, limit = 3): { total: number | null; entries: OpenalexWorksEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const meta = root?.meta as Record<string, unknown> | undefined;
  const results = root?.results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('openalex-works entries empty');
  const entries: OpenalexWorksEntry[] = [];
  for (const item of results) {
    const r = item as Record<string, unknown>;
    if (typeof r?.id !== 'string' || !r.id) throw new Error('openalex-works field invalid');
    if (typeof r?.title !== 'string' || !r.title) throw new Error('openalex-works field invalid');
    if (typeof r?.publication_year !== 'number') throw new Error('openalex-works field invalid');
    if (entries.length < limit) entries.push({ id: r.id, title: r.title, publicationYear: r.publication_year });
    else break;
  }
  if (entries.length === 0) throw new Error('openalex-works entries empty');
  return { total: typeof meta?.count === 'number' ? meta.count : null, entries };
}
export function verifyOpenalexWorksCatalogDraft(d: OpenalexWorksCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openalex-works') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENALEX_WORKS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 301454250) errors.push('totalResults');
  if (!d.totalResultsScope.includes('meta.count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || typeof e.publicationYear !== 'number') errors.push(`field:${e.id}`);
    if ('authorships' in e || 'abstract' in e) errors.push(`extra-detail:${e.id}`);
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
