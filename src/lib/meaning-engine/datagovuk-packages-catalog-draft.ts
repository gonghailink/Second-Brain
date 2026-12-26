// 意义引擎第七十二门 data.gov.uk 英国政府数据目录草案核（CMD254·liudi-real-s3bs-1225）
// 侦察真抓:data.gov.uk 官方 CKAN API(无 key),package_search?q=climate&rows=3;
// result.count 为 q=climate 查询口径,样本为第一页三条,非全部数据集明细。
// 英国政府数据集目录域,与 HDX 人道数据集、GOV.UK 银行假日、
// UK Parliament Members 不同域。样本只收 id/name/title/organizationTitle/
// numResources/metadataModified/licenseId,不收 creator_user_id 与 notes;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:
// NASA Exoplanet Archive TAP 探针 HTTP 200 未选(天文域近 JPL CAD),
// 留痕不绕、不取钥匙。
export interface DatagovukEntry {
  id: string; name: string; title: string; organizationTitle: string;
  numResources: number; metadataModified: string; licenseId: string | null;
}
export interface DatagovukCatalogDraft {
  source: 'datagovuk-packages'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DatagovukEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DATAGOVUK_ENDPOINT = 'https://data.gov.uk/api/3/action/package_search?q=climate&rows=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`datagovuk ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`datagovuk ${w} invalid`);
  return v;
}
export function parseDatagovuk(jsonText: string, limit = 3): { total: number; entries: DatagovukEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('datagovuk json invalid'); }
  const r = rec(root, 'root');
  if (r.success !== true) throw new Error('datagovuk success not true');
  const result = rec(r.result, 'result');
  const total = result.count;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('datagovuk count invalid');
  const rows = result.results;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('datagovuk entries missing');
  const entries: DatagovukEntry[] = [];
  for (const raw of rows) {
    const e = rec(raw, 'entry');
    const id = str(e.id, 'id');
    if (!UUID_RE.test(id)) throw new Error(`datagovuk id invalid: ${id}`);
    const name = str(e.name, 'name');
    if (!NAME_RE.test(name)) throw new Error(`datagovuk name invalid: ${name}`);
    const metadataModified = str(e.metadata_modified, 'metadata_modified');
    if (!DATE_RE.test(metadataModified)) throw new Error(`datagovuk date invalid: ${name}`);
    const numResources = e.num_resources;
    if (typeof numResources !== 'number' || !Number.isInteger(numResources) || numResources < 0) throw new Error(`datagovuk num_resources invalid: ${name}`);
    const org = rec(e.organization, 'organization');
    if (entries.length < limit) entries.push({
      id, name, title: str(e.title, 'title'),
      organizationTitle: str(org.title, 'organization.title'),
      numResources, metadataModified,
      licenseId: e.license_id === null || e.license_id === undefined ? null : str(e.license_id, 'license_id'),
    });
  }
  return { total, entries };
}
export function verifyDatagovukCatalogDraft(d: DatagovukCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'datagovuk-packages') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DATAGOVUK_ENDPOINT) errors.push('endpoint');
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
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!NAME_RE.test(e.name)) errors.push(`name:${e.name}`);
    if (!e.title || !e.organizationTitle) errors.push(`title:${e.name}`);
    if (!DATE_RE.test(e.metadataModified)) errors.push(`date:${e.name}`);
    if (!Number.isInteger(e.numResources) || e.numResources < 0) errors.push(`numResources:${e.name}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
