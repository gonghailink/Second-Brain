// 意义引擎第一百零三门 NuGet 包检索目录草案核
// (CMD254·liudi-real-s2e8-1225)
// 侦察真抓:NuGet 官方 search service API(无 key),q=climate&take=3;
// totalHits 28 为查询口径,样本为第一页三条,非全部包明细。.NET 包
// 注册表检索域,与 npm/crates.io/Packagist/Docker Hub 注册表、
// Mozilla 扩展不同域。样本只收 id/version/totalDownloads/verified,
// 不收 description/authors/owners/projectUrl/licenseUrl/versions;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:SWAPI people 探针 HTTP200 未选、Maven Central search
// 探针 HTTP200 未选,均未绕。
export interface NugetPackageEntry {
  id: string; version: string; totalDownloads: number; verified: boolean;
}
export interface NugetSearchCatalogDraft {
  source: 'nuget-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NugetPackageEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NUGET_SEARCH_ENDPOINT = 'https://azuresearch-usnc.nuget.org/query?q=climate&take=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nuget-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseNugetSearch(jsonText: string, limit = 3): { total: number; entries: NugetPackageEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nuget-search json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.totalHits) || (r.totalHits as number) <= 0) throw new Error('nuget-search totalHits invalid');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('nuget-search data missing');
  const entries: NugetPackageEntry[] = [];
  for (const raw of r.data) {
    const s = rec(raw, 'package');
    if (typeof s.id !== 'string' || !ID_RE.test(s.id)) throw new Error('nuget-search id invalid');
    if (typeof s.version !== 'string' || s.version.length === 0) throw new Error('nuget-search version invalid');
    if (!Number.isInteger(s.totalDownloads) || (s.totalDownloads as number) < 0) throw new Error('nuget-search totalDownloads invalid');
    if (typeof s.verified !== 'boolean') throw new Error('nuget-search verified invalid');
    if (entries.length < limit) entries.push({ id: s.id, version: s.version, totalDownloads: s.totalDownloads as number, verified: s.verified });
  }
  return { total: r.totalHits as number, entries };
}
export function verifyNugetSearchCatalogDraft(d: NugetSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nuget-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NUGET_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('NuGet package search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.version) errors.push(`version:${e.id}`);
    if (!Number.isInteger(e.totalDownloads) || e.totalDownloads < 0) errors.push(`totalDownloads:${e.id}`);
    if (typeof e.verified !== 'boolean') errors.push(`verified:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
