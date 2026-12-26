// 意义引擎第三十六门 npm Registry 软件包目录草案核（CMD254·liudi-real-s3aq-1225）
// 侦察真抓:registry.npmjs.org 官方(npm 注册表,无 key),-/v1/search?text=react&size=3;
// total=580852 为 text=react 查询口径,非全部 npm 包。软件包注册表域,与前三十五门(至 Nominatim 地理编码)不同域。
// 只做真样本解析+草案卡校验,许可未核(样本 license 字段仅源内字样)、商用不假设,
// 维护者邮箱等个人信息不入草案,送判/八维/真读恒 pending。
export interface NpmEntry {
  name: string; version: string; description: string; license: string;
  monthlyDownloads: number; weeklyDownloads: number; dependents: number;
}
export interface NpmCatalogDraft {
  source: 'npm-registry'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NpmEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NPM_ENDPOINT = 'https://registry.npmjs.org/-/v1/search?text=react&size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NAME_RE = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`npm ${w} not object`);
  return v as Record<string, unknown>;
}
function nonNegInt(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error(`npm ${w} invalid`);
  return n;
}
export function parseNpm(jsonText: string, limit = 3): { total: number; entries: NpmEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('npm json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.objects) || r.objects.length === 0) throw new Error('npm objects missing');
  const total = nonNegInt(r.total, 'total');
  if (total === 0) throw new Error('npm total zero');
  const seen = new Set<string>(); const entries: NpmEntry[] = [];
  for (const raw of r.objects) {
    const o = rec(raw, 'objects[]');
    const p = rec(o.package, 'package');
    const dl = rec(o.downloads, 'downloads');
    if (typeof p.name !== 'string' || !NAME_RE.test(p.name)) throw new Error('npm name invalid');
    if (seen.has(p.name)) throw new Error(`npm entry duplicate: ${p.name}`);
    seen.add(p.name);
    if (typeof p.version !== 'string' || p.version.length === 0) throw new Error('npm version missing');
    if (typeof p.description !== 'string' || p.description.length === 0) throw new Error('npm description missing');
    if (typeof p.license !== 'string' || p.license.length === 0) throw new Error('npm license missing');
    if (entries.length < limit) entries.push({
      name: p.name, version: p.version, description: p.description, license: p.license,
      monthlyDownloads: nonNegInt(dl.monthly, 'monthly'),
      weeklyDownloads: nonNegInt(dl.weekly, 'weekly'),
      dependents: nonNegInt(o.dependents, 'dependents'),
    });
  }
  return { total, entries };
}
export function verifyNpmCatalogDraft(d: NpmCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'npm-registry') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NPM_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('text=react')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!NAME_RE.test(e.name)) errors.push(`name:${e.name}`);
    if (!e.version || !e.description || !e.license) errors.push(`fields:${e.name}`);
    if (e.monthlyDownloads < 0 || e.weeklyDownloads < 0 || e.dependents < 0) errors.push(`counts:${e.name}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
