// 意义引擎第一百四十六门 RubyGems 包搜索目录草案核
// (CMD254·liudi-real-s3k4-1225)
// 侦察真抓:RubyGems 官方开放 API(无 key),
// /api/v1/search.json?query=rails;接口未给总数,
// totalResults=null 不垫数(本页 30 条为分页口径,非全集)。
// Ruby 包注册表域,与既有 npm/crates/nuget/packagist/maven
// 不同源;候选 World Bank 国家目录已被第一百四十五门并行
// 占用,避重改选本源。样本只收 name/version/downloads/
// licenses/platform,不收 authors/info/metadata 明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface RubyGemsEntry {
  name: string; version: string; downloads: number;
  licenses: string[]; platform: string;
}
export interface RubyGemsCatalogDraft {
  source: 'rubygems-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: RubyGemsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const RUBYGEMS_ENDPOINT = 'https://rubygems.org/api/v1/search.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`rubygems ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`rubygems ${w} invalid`);
  return v;
}
export function parseRubyGems(jsonText: string, limit = 3): { total: number | null; entries: RubyGemsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('rubygems json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('rubygems gems empty');
  const entries: RubyGemsEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'gem');
    if (typeof e.downloads !== 'number' || !Number.isInteger(e.downloads) || e.downloads < 0) throw new Error('rubygems downloads invalid');
    const licenses = Array.isArray(e.licenses) ? e.licenses.filter((x): x is string => typeof x === 'string') : [];
    if (entries.length < limit) entries.push({
      name: str(e.name, 'name'), version: str(e.version, 'version'),
      downloads: e.downloads, licenses, platform: str(e.platform, 'platform'),
    });
  }
  return { total: null, entries };
}
export function verifyRubyGemsCatalogDraft(d: RubyGemsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'rubygems-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== RUBYGEMS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults-padded');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.version || !e.platform) errors.push(`field:${e.name}`);
    if (!Number.isInteger(e.downloads) || e.downloads < 0) errors.push(`downloads:${e.name}`);
    if ('authors' in e || 'info' in e || 'metadata' in e) errors.push(`extra-detail:${e.name}`);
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
