// 意义引擎第四十八门 crates.io Rust 包注册表目录草案核（CMD254·liudi-real-s3bc-1225）
// 侦察真抓:crates.io 官方 Rust crate 注册表 API(无 key,带描述性 User-Agent),
// /api/v1/crates?per_page=3&sort=downloads;meta.total=423264 为注册表 crate
// 总数口径,样本为下载量前三,非全部 crate 明细。Rust 包注册表域,与第三十六门
// npm JavaScript 注册表不同域。下载量为抓取时刻快照。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface CratesIoEntry {
  id: string; name: string; downloads: number; recentDownloads: number;
  maxVersion: string; numVersions: number; description: string; updatedAt: string;
}
export interface CratesIoCatalogDraft {
  source: 'crates-io'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CratesIoEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CRATES_IO_ENDPOINT = 'https://crates.io/api/v1/crates?per_page=3&sort=downloads';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CRATE_ID_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`crates-io ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`crates-io ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`crates-io ${w} invalid`);
  return v;
}
export function parseCratesIo(jsonText: string, limit = 3): { total: number; entries: CratesIoEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('crates-io json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.crates) || r.crates.length === 0) throw new Error('crates-io entries missing');
  const meta = rec(r.meta, 'meta');
  const total = num(meta.total, 'meta.total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('crates-io total invalid');
  const entries: CratesIoEntry[] = [];
  for (const raw of r.crates) {
    const it = rec(raw, 'entry');
    const id = str(it.id, 'id');
    if (!CRATE_ID_RE.test(id)) throw new Error(`crates-io crate id invalid: ${id}`);
    const downloads = num(it.downloads, 'downloads');
    const recentDownloads = num(it.recent_downloads, 'recent_downloads');
    const numVersions = num(it.num_versions, 'num_versions');
    if (downloads < 0 || recentDownloads < 0 || !Number.isInteger(numVersions) || numVersions <= 0) throw new Error('crates-io counts invalid');
    if (entries.length < limit) entries.push({
      id, name: str(it.name, 'name'), downloads, recentDownloads,
      maxVersion: str(it.max_version, 'max_version'), numVersions,
      description: str(it.description, 'description'), updatedAt: str(it.updated_at ?? it.created_at, 'updated_at'),
    });
  }
  return { total, entries };
}
export function verifyCratesIoCatalogDraft(d: CratesIoCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'crates-io') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CRATES_IO_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('meta.total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CRATE_ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!(e.downloads >= 0) || !(e.recentDownloads >= 0) || !Number.isInteger(e.numVersions) || e.numVersions <= 0) errors.push(`fields:${e.id}`);
    if (!e.name || !e.maxVersion || !e.description || !e.updatedAt) errors.push(`identity:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
