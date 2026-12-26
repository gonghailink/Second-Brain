// 意义引擎第五十七门 HDX 人道数据集目录草案核（CMD254·liudi-real-s1bn-1225）
// 侦察真抓:HDX(Humanitarian Data Exchange)官方 CKAN API(无 key),
// package_search?q=climate&rows=3;count=2988 为该查询口径命中总数,
// 样本为第一页三条,非全部 HDX 数据集明细。
// 人道主义数据集目录域,与 FEMA 灾害援助、WHO 健康指标、World Bank 指标不同域。
// 样本只收 id/name/title/licenseId/numResources/datasetSource,
// 不收 creator/maintainer 个人标识与 notes 内联系方式;许可逐件不同未核、商用不假设,
// 送判/八维/真读恒 pending。候选 ReliefWeb v1 已停用(410)、v2 须批准 appname(403),
// 留痕不绕、不取钥匙。
export interface HdxDatasetEntry {
  id: string; name: string; title: string; licenseId: string;
  numResources: number; datasetSource: string;
}
export interface HdxDatasetsCatalogDraft {
  source: 'hdx-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: HdxDatasetEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HDX_DATASETS_ENDPOINT = 'https://data.humdata.org/api/3/action/package_search?q=climate&rows=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`hdx-datasets ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`hdx-datasets ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`hdx-datasets ${w} invalid`);
  return v;
}
export function parseHdxDatasets(jsonText: string, limit = 3): { total: number; entries: HdxDatasetEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hdx-datasets json invalid'); }
  const r = rec(root, 'root');
  if (r.success !== true) throw new Error('hdx-datasets success not true');
  const result = rec(r.result, 'result');
  if (!Array.isArray(result.results) || result.results.length === 0) throw new Error('hdx-datasets entries missing');
  const total = num(result.count, 'count');
  if (!Number.isInteger(total) || total <= 0) throw new Error('hdx-datasets count invalid');
  const entries: HdxDatasetEntry[] = [];
  for (const raw of result.results) {
    const d = rec(raw, 'result-item');
    const id = str(d.id, 'id');
    if (!UUID_RE.test(id)) throw new Error(`hdx-datasets id invalid: ${id}`);
    const numResources = num(d.num_resources, 'num_resources');
    if (!Number.isInteger(numResources) || numResources < 0) throw new Error(`hdx-datasets num_resources invalid: ${id}`);
    if (entries.length < limit) {
      entries.push({
        id, name: str(d.name, 'name'), title: str(d.title, 'title'),
        licenseId: str(d.license_id, 'license_id'), numResources,
        datasetSource: str(d.dataset_source, 'dataset_source'),
      });
    }
  }
  return { total, entries };
}
export function verifyHdxDatasetsCatalogDraft(d: HdxDatasetsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hdx-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HDX_DATASETS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('package_search query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!e.licenseId) errors.push(`licenseId:${e.id}`);
    if (!Number.isInteger(e.numResources) || e.numResources < 0) errors.push(`numResources:${e.id}`);
    if (!e.datasetSource) errors.push(`datasetSource:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
