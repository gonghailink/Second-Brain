// 意义引擎第八十二门 CMS Provider Data 数据集目录草案核（CMD254·liudi-real-s1d5-1225）
// 侦察真抓:data.cms.gov 官方 metastore API(无 key),provider-data
// 数据集目录;数组长度 239 为目录口径,样本为前三条,非全部数据集
// 明细。美国医疗服务提供者数据目录域,与 CDC 死亡率、
// ClinicalTrials 试验、DailyMed 药品标签不同域。样本只收
// identifier/title/modified/accessLevel,不收 contactPoint 与
// keyword 明细;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:波兰 BDL 探针 HTTP 429 未绕,CERN Open Data 探针
// HTTP 200 已被第八十门占用不撞门,PDBe 搜索探针 HTTP 200 样本
// pdb_id 重复未选,荷兰 CBS OData 探针 HTTP 200 无总数未选。
export interface CmsProviderDatasetEntry {
  identifier: string; title: string; modified: string; accessLevel: string;
}
export interface CmsProviderDatasetsCatalogDraft {
  source: 'cms-provider-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CmsProviderDatasetEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CMS_PROVIDER_DATASETS_ENDPOINT = 'https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items?show-reference-ids=false';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z0-9]{4}-[a-z0-9]{4}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cms-provider-datasets ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseCmsProviderDatasets(jsonText: string, limit = 3): { total: number; entries: CmsProviderDatasetEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cms-provider-datasets json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('cms-provider-datasets items missing');
  const entries: CmsProviderDatasetEntry[] = [];
  for (const raw of root) {
    const r = rec(raw, 'item');
    const { identifier, title, modified, accessLevel } = r;
    if (typeof identifier !== 'string' || !ID_RE.test(identifier)) throw new Error('cms-provider-datasets identifier invalid');
    if (typeof title !== 'string' || title.length === 0) throw new Error('cms-provider-datasets title invalid');
    if (typeof modified !== 'string' || !DATE_RE.test(modified)) throw new Error('cms-provider-datasets modified invalid');
    if (typeof accessLevel !== 'string' || accessLevel.length === 0) throw new Error('cms-provider-datasets accessLevel invalid');
    if (entries.length < limit) entries.push({ identifier, title, modified, accessLevel });
  }
  return { total: root.length, entries };
}
export function verifyCmsProviderDatasetsCatalogDraft(d: CmsProviderDatasetsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cms-provider-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CMS_PROVIDER_DATASETS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('provider-data catalog scope')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.identifier));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.identifier)) errors.push(`identifier:${e.identifier}`);
    if (!DATE_RE.test(e.modified)) errors.push(`modified:${e.identifier}`);
    if (!e.title || !e.accessLevel) errors.push(`fields:${e.identifier}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
