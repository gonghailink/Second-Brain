// 意义引擎第六十门 DBnomics 经济数据集搜索目录草案核（CMD254·liudi-real-s1br-1225）
// 侦察真抓:DBnomics 官方 API v22(无 key),search?q=climate&limit=3&offset=0;
// results.num_found=329 为该查询口径命中数据集总数,样本为第一页三条,
// 非全部 DBnomics 数据集明细。经济时间序列数据集目录域,与 World Bank 指标、
// Eurostat 统计、BLS 劳工、Treasury 财政数据不同域(聚合多 provider 目录)。
// 样本只收 code/name/providerCode/providerName/nbSeries/nbMatchingSeries,
// 不收 description 长文;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选 Met Museum 探针 HTTP 410、Launch Library HTTP 429,留痕不绕、不取钥匙。
export interface DbnomicsDatasetEntry {
  code: string; name: string; providerCode: string; providerName: string;
  nbSeries: number; nbMatchingSeries: number;
}
export interface DbnomicsDatasetsCatalogDraft {
  source: 'dbnomics-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DbnomicsDatasetEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DBNOMICS_DATASETS_ENDPOINT = 'https://api.db.nomics.world/v22/search?q=climate&limit=3&offset=0';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[A-Za-z0-9_@.\-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`dbnomics-datasets ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`dbnomics-datasets ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`dbnomics-datasets ${w} invalid`);
  return v;
}
export function parseDbnomicsDatasets(jsonText: string, limit = 3): { total: number; entries: DbnomicsDatasetEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('dbnomics-datasets json invalid'); }
  const results = rec(rec(root, 'root').results, 'results');
  if (!Array.isArray(results.docs) || results.docs.length === 0) throw new Error('dbnomics-datasets entries missing');
  const total = num(results.num_found, 'num_found');
  if (!Number.isInteger(total) || total <= 0) throw new Error('dbnomics-datasets total invalid');
  const entries: DbnomicsDatasetEntry[] = [];
  for (const raw of results.docs) {
    const d = rec(raw, 'doc');
    const code = str(d.code, 'code');
    if (!CODE_RE.test(code)) throw new Error(`dbnomics-datasets code invalid: ${code}`);
    const providerCode = str(d.provider_code, 'provider_code');
    if (!CODE_RE.test(providerCode)) throw new Error(`dbnomics-datasets provider_code invalid: ${code}`);
    const nbSeries = num(d.nb_series, 'nb_series');
    if (!Number.isInteger(nbSeries) || nbSeries < 0) throw new Error(`dbnomics-datasets nb_series invalid: ${code}`);
    const nbMatchingSeries = num(d.nb_matching_series, 'nb_matching_series');
    if (!Number.isInteger(nbMatchingSeries) || nbMatchingSeries < 0) throw new Error(`dbnomics-datasets nb_matching_series invalid: ${code}`);
    if (entries.length < limit) {
      entries.push({
        code, name: str(d.name, 'name'), providerCode,
        providerName: str(d.provider_name, 'provider_name'), nbSeries, nbMatchingSeries,
      });
    }
  }
  return { total, entries };
}
export function verifyDbnomicsDatasetsCatalogDraft(d: DbnomicsDatasetsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'dbnomics-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DBNOMICS_DATASETS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('search query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => `${e.providerCode}/${e.code}`));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.code}`);
    if (!e.name) errors.push(`name:${e.code}`);
    if (!CODE_RE.test(e.providerCode)) errors.push(`providerCode:${e.code}`);
    if (!e.providerName) errors.push(`providerName:${e.code}`);
    if (!Number.isInteger(e.nbSeries) || e.nbSeries < 0) errors.push(`nbSeries:${e.code}`);
    if (!Number.isInteger(e.nbMatchingSeries) || e.nbMatchingSeries < 0) errors.push(`nbMatchingSeries:${e.code}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
