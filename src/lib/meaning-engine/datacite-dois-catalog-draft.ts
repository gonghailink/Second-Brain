// 意义引擎第五十一门 DataCite 研究数据 DOI 目录草案核（CMD254·liudi-real-s6bf-1225）
// 侦察真抓:DataCite 官方 REST API(无 key),/dois?query=climate&page[size]=3&page[number]=1;
// meta.total=656047 为 query=climate 查询口径,样本为第一页三条,非全部 DataCite DOI。
// 研究数据 DOI 注册域,与 Crossref 出版商元数据不同域。备选 OpenAlex 探针 HTTP429
// 限流留痕不绕、不取钥匙。许可未核、商用不假设,送判/八维/真读恒 pending。
export interface DataCiteEntry {
  doi: string; title: string; publisher: string; publicationYear: number;
  resourceTypeGeneral: string; state: string; url: string;
}
export interface DataCiteCatalogDraft {
  source: 'datacite-dois'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DataCiteEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DATACITE_ENDPOINT = 'https://api.datacite.org/dois?query=climate&page[size]=3&page[number]=1';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOI_RE = /^10\.\d{4,9}\/\S+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`datacite ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`datacite ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`datacite ${w} invalid`);
  return v;
}
export function parseDataCite(jsonText: string, limit = 3): { total: number; entries: DataCiteEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('datacite json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('datacite entries missing');
  const total = num(rec(r.meta, 'meta').total, 'meta.total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('datacite total invalid');
  const entries: DataCiteEntry[] = [];
  for (const raw of r.data) {
    const a = rec(rec(raw, 'entry').attributes, 'attributes');
    const doi = str(a.doi, 'doi');
    if (!DOI_RE.test(doi)) throw new Error(`datacite doi invalid: ${doi}`);
    if (!Array.isArray(a.titles) || a.titles.length === 0) throw new Error('datacite titles missing');
    const title = str(rec(a.titles[0], 'title').title, 'title');
    const year = num(a.publicationYear, 'publicationYear');
    if (!Number.isInteger(year) || year < 1000 || year > 9999) throw new Error('datacite year invalid');
    if (entries.length < limit) entries.push({
      doi, title, publisher: str(a.publisher, 'publisher'), publicationYear: year,
      resourceTypeGeneral: str(rec(a.types, 'types').resourceTypeGeneral, 'resourceTypeGeneral'),
      state: str(a.state, 'state'), url: str(a.url, 'url'),
    });
  }
  return { total, entries };
}
export function verifyDataCiteCatalogDraft(d: DataCiteCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'datacite-dois') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DATACITE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('query=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const dois = new Set(d.entries.map((e) => e.doi));
  if (dois.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOI_RE.test(e.doi)) errors.push(`doi:${e.doi}`);
    if (!e.title || !e.publisher || !e.resourceTypeGeneral) errors.push(`identity:${e.doi}`);
    if (!Number.isInteger(e.publicationYear) || e.publicationYear < 1000 || e.publicationYear > 9999) errors.push(`year:${e.doi}`);
    if (e.state !== 'findable' || !e.url.startsWith('https://')) errors.push(`state/url:${e.doi}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
