// 意义引擎第九十八门 Canada Open Government 数据集目录草案核（CMD254·liudi-real-s1f2-1225）
// 侦察真抓:open.canada.ca 官方 CKAN package_search API(无 key),
// q=climate&rows=3;result.count 2912 为 q=climate 查询口径,样本为
// 第一页三条,非全部加拿大开放数据集明细。加拿大联邦开放数据目录域,
// 与 data.gov.uk 数据集、HDX 人道数据集、CMS Provider 数据集不同域。
// 样本只收 id/title/metadataModified/licenseId/organizationName,
// 不收 author_email/maintainer/资源链接/描述;许可未核(样本
// license_id 仅原样登记不作商用结论)、商用不假设,送判/八维/
// 真读恒 pending,不绕、不取钥匙。候选留痕:catalog.data.gov
// package_search HTTP404、data.gov.au CKAN HTTP503、Frankfurter
// currencies HTTP301 未选。
export interface CanadaOpenDataPackageEntry {
  id: string; title: string; metadataModified: string;
  licenseId: string; organizationName: string;
}
export interface CanadaOpenDataPackagesCatalogDraft {
  source: 'canada-open-data-packages'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CanadaOpenDataPackageEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CANADA_OPEN_DATA_PACKAGES_ENDPOINT = 'https://open.canada.ca/data/en/api/3/action/package_search?q=climate&rows=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ORG_RE = /^[a-z0-9-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`canada-open-data-packages ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseCanadaOpenDataPackages(jsonText: string, limit = 3): { total: number; entries: CanadaOpenDataPackageEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('canada-open-data-packages json invalid'); }
  const r = rec(root, 'root');
  if (r.success !== true) throw new Error('canada-open-data-packages success invalid');
  const result = rec(r.result, 'result');
  if (!Number.isInteger(result.count) || (result.count as number) <= 0) throw new Error('canada-open-data-packages count invalid');
  if (!Array.isArray(result.results) || result.results.length === 0) throw new Error('canada-open-data-packages results missing');
  const entries: CanadaOpenDataPackageEntry[] = [];
  for (const raw of result.results) {
    const s = rec(raw, 'result-entry');
    if (typeof s.id !== 'string' || !UUID_RE.test(s.id)) throw new Error('canada-open-data-packages id invalid');
    if (typeof s.title !== 'string' || s.title.length === 0) throw new Error('canada-open-data-packages title invalid');
    if (typeof s.metadata_modified !== 'string' || Number.isNaN(Date.parse(s.metadata_modified))) throw new Error('canada-open-data-packages metadata_modified invalid');
    if (typeof s.license_id !== 'string' || s.license_id.length === 0) throw new Error('canada-open-data-packages license_id invalid');
    const org = rec(s.organization, 'organization');
    if (typeof org.name !== 'string' || !ORG_RE.test(org.name)) throw new Error('canada-open-data-packages organization invalid');
    if (entries.length < limit) entries.push({
      id: s.id, title: s.title, metadataModified: s.metadata_modified,
      licenseId: s.license_id, organizationName: org.name,
    });
  }
  return { total: result.count as number, entries };
}
export function verifyCanadaOpenDataPackagesCatalogDraft(d: CanadaOpenDataPackagesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'canada-open-data-packages') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CANADA_OPEN_DATA_PACKAGES_ENDPOINT) errors.push('endpoint');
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
    if (!e.title) errors.push(`title:${e.id}`);
    if (Number.isNaN(Date.parse(e.metadataModified))) errors.push(`metadataModified:${e.id}`);
    if (!e.licenseId) errors.push(`licenseId:${e.id}`);
    if (!ORG_RE.test(e.organizationName)) errors.push(`organizationName:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
