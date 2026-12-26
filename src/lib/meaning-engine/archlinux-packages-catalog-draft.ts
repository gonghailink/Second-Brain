// 意义引擎第一百四十八门 Arch Linux 软件包搜索目录草案核
// (CMD254·liudi-real-s6k9-1225)
// 侦察真抓:Arch Linux 官方 packages search JSON API(无 key),
// /packages/search/json/?q=python;接口明示 count 总数,
// totalResults 保留 count 查询口径,样本前三条非全部明细。
// Linux 发行版软件包仓库域,与既有 npm/crates/nuget/
// packagist/maven/rubygems 语言包注册表及 Docker Hub
// 不同源;候选 ReliefWeb v2 需批准 appname、OpenAlex/
// Semantic Scholar/GitLab 429、ECB/Comtrade 超时、
// Art Institute 403,均未绕。样本只收 pkgname/repo/arch/
// pkgver/pkgrel/licenses/compressedSize,不收 maintainers/
// packager/depends/pkgdesc 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface ArchLinuxEntry {
  pkgname: string; repo: string; arch: string;
  pkgver: string; pkgrel: string; licenses: string[];
  compressedSize: number;
}
export interface ArchLinuxCatalogDraft {
  source: 'archlinux-packages'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: ArchLinuxEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ARCHLINUX_ENDPOINT = 'https://archlinux.org/packages/search/json/';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`archlinux ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`archlinux ${w} invalid`);
  return v;
}
export function parseArchLinux(jsonText: string, limit = 3): { total: number | null; entries: ArchLinuxEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('archlinux json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('archlinux results empty');
  const total = typeof r.count === 'number' && Number.isInteger(r.count) && r.count >= 0 ? r.count : null;
  const entries: ArchLinuxEntry[] = [];
  for (const item of r.results) {
    const e = rec(item, 'package');
    if (typeof e.compressed_size !== 'number' || !Number.isInteger(e.compressed_size) || e.compressed_size < 0) throw new Error('archlinux compressed_size invalid');
    const licenses = Array.isArray(e.licenses) ? e.licenses.filter((x): x is string => typeof x === 'string') : [];
    if (entries.length < limit) entries.push({
      pkgname: str(e.pkgname, 'pkgname'), repo: str(e.repo, 'repo'),
      arch: str(e.arch, 'arch'), pkgver: str(e.pkgver, 'pkgver'),
      pkgrel: str(e.pkgrel, 'pkgrel'), licenses,
      compressedSize: e.compressed_size,
    });
  }
  return { total, entries };
}
export function verifyArchLinuxCatalogDraft(d: ArchLinuxCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'archlinux-packages') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ARCHLINUX_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.pkgname));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.pkgname || !e.repo || !e.arch || !e.pkgver || !e.pkgrel) errors.push(`field:${e.pkgname}`);
    if (!Number.isInteger(e.compressedSize) || e.compressedSize < 0) errors.push(`compressedSize:${e.pkgname}`);
    if ('maintainers' in e || 'packager' in e || 'depends' in e || 'pkgdesc' in e) errors.push(`extra-detail:${e.pkgname}`);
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
