// 意义引擎第八十五门 Packagist 包搜索目录草案核（CMD254·liudi-real-s6d9-1225）
// 侦察真抓:packagist.org 官方 search.json API(无 key),PHP/Composer
// 包注册表搜索目录;total=42 为 q=climate 查询口径,样本为第一页
// 三条,非全部包明细。PHP 包注册表域,与 npm JS 包、crates.io
// Rust 包、Docker Hub 容器镜像不同域。样本只收
// name/downloads/favers,不收 description/repository/url;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:NuGet 搜索探针 HTTP 200(totalHits=28,载荷含 authors)
// 未选,Maven Central 探针 HTTP 200(numFound=2)未选。
export interface PackagistSearchEntry {
  name: string; downloads: number; favers: number;
}
export interface PackagistSearchCatalogDraft {
  source: 'packagist-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: PackagistSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PACKAGIST_SEARCH_ENDPOINT = 'https://packagist.org/search.json?q=climate&per_page=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NAME_RE = /^[a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`packagist-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parsePackagistSearch(jsonText: string, limit = 3): { total: number; entries: PackagistSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('packagist-search json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('packagist-search results missing');
  if (!Number.isInteger(r.total) || (r.total as number) <= 0) throw new Error('packagist-search total invalid');
  const entries: PackagistSearchEntry[] = [];
  for (const raw of r.results) {
    const e = rec(raw, 'result');
    const { name, downloads, favers } = e;
    if (typeof name !== 'string' || !NAME_RE.test(name)) throw new Error('packagist-search name invalid');
    if (!Number.isInteger(downloads) || (downloads as number) < 0) throw new Error('packagist-search downloads invalid');
    if (!Number.isInteger(favers) || (favers as number) < 0) throw new Error('packagist-search favers invalid');
    if (entries.length < limit) entries.push({ name, downloads: downloads as number, favers: favers as number });
  }
  return { total: r.total as number, entries };
}
export function verifyPackagistSearchCatalogDraft(d: PackagistSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'packagist-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PACKAGIST_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('q=climate query scope')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.name));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!NAME_RE.test(e.name)) errors.push(`name:${e.name}`);
    if (!Number.isInteger(e.downloads) || e.downloads < 0) errors.push(`downloads:${e.name}`);
    if (!Number.isInteger(e.favers) || e.favers < 0) errors.push(`favers:${e.name}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
