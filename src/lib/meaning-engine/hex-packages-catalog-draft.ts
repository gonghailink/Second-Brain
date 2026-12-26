// 意义引擎第一百五十门 Hex.pm 包搜索目录草案核
// (CMD254·liudi-real-s3k8-1225)
// 侦察真抓:Hex.pm 官方 packages API(无 key),
// /api/packages?search=phoenix;接口返回数组未给总数,
// totalResults=null 不垫数(本页 100 条为分页口径非全集),
// 样本前三条非全部明细。Elixir/Erlang 包注册表域,
// 与既有 npm/crates/nuget/packagist/maven/rubygems/
// archlinux 不同源。样本只收 name/latestVersion/
// latestStableVersion/repository/licenses/downloadsAll/
// updatedAt,不收 meta.description/links/maintainers/
// releases/configs 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface HexEntry {
  name: string; latestVersion: string; latestStableVersion: string;
  repository: string; licenses: string[]; downloadsAll: number;
  updatedAt: string;
}
export interface HexCatalogDraft {
  source: 'hex-packages'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: HexEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HEX_ENDPOINT = 'https://hex.pm/api/packages';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`hex ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`hex ${w} invalid`);
  return v;
}
export function parseHex(jsonText: string, limit = 3): { total: number | null; entries: HexEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hex json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('hex results empty');
  const entries: HexEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'package');
    const meta = rec(e.meta, 'meta');
    const downloads = rec(e.downloads, 'downloads');
    if (typeof downloads.all !== 'number' || !Number.isInteger(downloads.all) || downloads.all < 0) throw new Error('hex downloads.all invalid');
    const licenses = Array.isArray(meta.licenses) ? meta.licenses.filter((x): x is string => typeof x === 'string') : [];
    if (entries.length < limit) entries.push({
      name: str(e.name, 'name'),
      latestVersion: str(e.latest_version, 'latest_version'),
      latestStableVersion: str(e.latest_stable_version, 'latest_stable_version'),
      repository: str(e.repository, 'repository'),
      licenses, downloadsAll: downloads.all,
      updatedAt: str(e.updated_at ?? e.created_at, 'updated_at'),
    });
  }
  return { total: null, entries };
}
export function verifyHexCatalogDraft(d: HexCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hex-packages') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HEX_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.latestVersion || !e.latestStableVersion || !e.repository || !e.updatedAt) errors.push(`field:${e.name}`);
    if (!Number.isInteger(e.downloadsAll) || e.downloadsAll < 0) errors.push(`downloadsAll:${e.name}`);
    if ('meta' in e || 'releases' in e || 'configs' in e || 'description' in e) errors.push(`extra-detail:${e.name}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
