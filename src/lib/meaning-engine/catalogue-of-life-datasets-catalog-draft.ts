// 意义引擎第六十三门 Catalogue of Life 分类数据集注册表目录草案核（CMD254·liudi-real-s3bg-1225）
// 侦察真抓:Catalogue of Life 官方 API(无 key),dataset?limit=3;
// total=65722 为数据集注册表总数口径,样本为第一页三条,
// 非全部数据集明细。分类数据集注册表域,与 GBIF 物种产出、
// PaleobiologyDB 化石产出、iNaturalist 观察不同域。
// 样本只收 key/title/alias/type/origin/version/size,
// 不收 publisher 邮箱与地址;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选 Census ACS 探针 HTTP 302 missing_key、Art Institute of Chicago HTTP 403、
// Openverse HTTP 429、catalog.data.gov HTTP 404、IMF DataMapper HTTP 403,留痕不绕、不取钥匙。
export interface CatalogueOfLifeDatasetEntry {
  key: number; title: string; alias: string; type: string;
  origin: string; version: string; size: number;
}
export interface CatalogueOfLifeDatasetsCatalogDraft {
  source: 'catalogue-of-life-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CatalogueOfLifeDatasetEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CATALOGUE_OF_LIFE_DATASETS_ENDPOINT = 'https://api.catalogueoflife.org/dataset?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`catalogue-of-life-datasets ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`catalogue-of-life-datasets ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`catalogue-of-life-datasets ${w} invalid`);
  return v;
}
export function parseCatalogueOfLifeDatasets(jsonText: string, limit = 3): { total: number; entries: CatalogueOfLifeDatasetEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('catalogue-of-life-datasets json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.result) || r.result.length === 0) throw new Error('catalogue-of-life-datasets entries missing');
  const total = num(r.total, 'total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('catalogue-of-life-datasets total invalid');
  const entries: CatalogueOfLifeDatasetEntry[] = [];
  for (const raw of r.result) {
    const d = rec(raw, 'dataset');
    const key = num(d.key, 'key');
    if (!Number.isInteger(key) || key <= 0) throw new Error(`catalogue-of-life-datasets key invalid: ${key}`);
    const size = num(d.size, 'size');
    if (!Number.isInteger(size) || size < 0) throw new Error(`catalogue-of-life-datasets size invalid: ${key}`);
    if (entries.length < limit) {
      entries.push({
        key, title: str(d.title, 'title'), alias: str(d.alias, 'alias'),
        type: str(d.type, 'type'), origin: str(d.origin, 'origin'),
        version: str(d.version, 'version'), size,
      });
    }
  }
  return { total, entries };
}
export function verifyCatalogueOfLifeDatasetsCatalogDraft(d: CatalogueOfLifeDatasetsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'catalogue-of-life-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CATALOGUE_OF_LIFE_DATASETS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('dataset registry')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.key));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.key) || e.key <= 0) errors.push(`key:${e.key}`);
    if (!e.title) errors.push(`title:${e.key}`);
    if (!e.alias) errors.push(`alias:${e.key}`);
    if (!e.type) errors.push(`type:${e.key}`);
    if (!e.origin) errors.push(`origin:${e.key}`);
    if (!e.version) errors.push(`version:${e.key}`);
    if (!Number.isInteger(e.size) || e.size < 0) errors.push(`size:${e.key}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
