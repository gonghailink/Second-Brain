// 意义引擎第六十七门 Zenodo 研究仓记录目录草案核（CMD254·liudi-real-s1bz-1225）
// 侦察真抓:Zenodo 官方 API(无 key),records?q=climate&size=3;
// hits.total 126095 为 q=climate 查询口径,样本为第一页三条,非全部记录明细。
// 研究仓记录域,与 DataCite DOI 注册、DOAJ 期刊文章、Internet Archive
// 馆藏、INSPIRE-HEP 文献不同域。样本只收 id/doi/title/publicationDate/
// resourceType/accessRight/licenseId/fileCount,不收 creators/description/
// 文件链接;许可未核(逐记录 licenseId 如实登记)、商用不假设,
// 送判/八维/真读恒 pending。
// 候选留痕:V&A Museum 与 Dryad 探针 HTTP 200 未选(域较近既有门),
// 留痕不绕、不取钥匙。
export interface ZenodoRecordEntry {
  id: number; doi: string; title: string; publicationDate: string;
  resourceType: string; accessRight: string; licenseId: string | null;
  fileCount: number;
}
export interface ZenodoRecordsCatalogDraft {
  source: 'zenodo-records'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ZenodoRecordEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ZENODO_RECORDS_ENDPOINT = 'https://zenodo.org/api/records?q=climate&size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOI_RE = /^10\.5281\/zenodo\.\d+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`zenodo-records ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`zenodo-records ${w} invalid`);
  return v;
}
export function parseZenodoRecords(jsonText: string, limit = 3): { total: number; entries: ZenodoRecordEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('zenodo-records json invalid'); }
  const hits = rec(rec(root, 'root').hits, 'hits');
  const total = hits.total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('zenodo-records total invalid');
  const rows = hits.hits;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('zenodo-records entries missing');
  const entries: ZenodoRecordEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'row');
    const id = r.id;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw new Error('zenodo-records id invalid');
    const doi = str(r.doi, 'doi');
    if (!DOI_RE.test(doi)) throw new Error(`zenodo-records doi invalid: ${id}`);
    const m = rec(r.metadata, 'metadata');
    const publicationDate = str(m.publication_date, 'publication_date');
    if (!DATE_RE.test(publicationDate)) throw new Error(`zenodo-records date invalid: ${id}`);
    const rt = rec(m.resource_type, 'resource_type');
    const license = m.license === undefined || m.license === null ? null : str(rec(m.license, 'license').id, 'license.id');
    const files = r.files;
    if (files !== undefined && !Array.isArray(files)) throw new Error(`zenodo-records files invalid: ${id}`);
    if (entries.length < limit) {
      entries.push({
        id, doi, title: str(m.title, 'title'), publicationDate,
        resourceType: str(rt.type, 'resource_type.type'),
        accessRight: str(m.access_right, 'access_right'),
        licenseId: license, fileCount: Array.isArray(files) ? files.length : 0,
      });
    }
  }
  return { total, entries };
}
export function verifyZenodoRecordsCatalogDraft(d: ZenodoRecordsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'zenodo-records') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ZENODO_RECORDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('q=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!DOI_RE.test(e.doi)) errors.push(`doi:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!DATE_RE.test(e.publicationDate)) errors.push(`date:${e.id}`);
    if (!e.resourceType) errors.push(`resourceType:${e.id}`);
    if (!e.accessRight) errors.push(`accessRight:${e.id}`);
    if (e.licenseId !== null && !e.licenseId) errors.push(`licenseId:${e.id}`);
    if (!Number.isInteger(e.fileCount) || e.fileCount < 0) errors.push(`fileCount:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
