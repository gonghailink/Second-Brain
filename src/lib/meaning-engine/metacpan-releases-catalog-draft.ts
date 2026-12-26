// 意义引擎第一百五十一门 MetaCPAN 发布搜索目录草案核
// (CMD254·liudi-real-s2m8-1225)
// 侦察真抓:MetaCPAN 官方 fastapi release _search API(无 key),
// q=distribution:Moose&size=3;接口明示 hits.total=293,
// totalResults=293 明标该查询命中口径非 CPAN 全集,
// 样本前三条非全部明细。Perl/CPAN 包注册表域,
// 与既有 npm/crates/nuget/packagist/maven/rubygems/
// archlinux/hex 不同源。样本只收 distribution/version/
// date/author/license/status/maturity,不收 abstract/
// dependency/metadata/resources 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface MetacpanEntry {
  distribution: string; version: string; date: string;
  author: string; license: string[]; status: string; maturity: string;
}
export interface MetacpanCatalogDraft {
  source: 'metacpan-releases'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: MetacpanEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const METACPAN_ENDPOINT = 'https://fastapi.metacpan.org/v1/release/_search';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`metacpan ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`metacpan ${w} invalid`);
  return v;
}
export function parseMetacpan(jsonText: string, limit = 3): { total: number | null; entries: MetacpanEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('metacpan json invalid'); }
  const hits = rec(rec(root, 'root').hits, 'hits');
  if (typeof hits.total !== 'number' || !Number.isInteger(hits.total) || hits.total < 0) throw new Error('metacpan total invalid');
  if (!Array.isArray(hits.hits) || hits.hits.length === 0) throw new Error('metacpan results empty');
  const entries: MetacpanEntry[] = [];
  for (const item of hits.hits) {
    const e = rec(rec(item, 'hit')._source, '_source');
    const license = Array.isArray(e.license) ? e.license.filter((x): x is string => typeof x === 'string') : [];
    if (entries.length < limit) entries.push({
      distribution: str(e.distribution, 'distribution'),
      version: str(e.version, 'version'),
      date: str(e.date, 'date'),
      author: str(e.author, 'author'),
      license,
      status: str(e.status, 'status'),
      maturity: str(e.maturity, 'maturity'),
    });
  }
  return { total: hits.total, entries };
}
export function verifyMetacpanCatalogDraft(d: MetacpanCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'metacpan-releases') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== METACPAN_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 293) errors.push('totalResults');
  if (!d.totalResultsScope.includes('293')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.distribution}@${e.version}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.distribution || !e.version || !e.date || !e.author || !e.status || !e.maturity) errors.push(`field:${e.distribution}`);
    if ('abstract' in e || 'dependency' in e || 'metadata' in e || 'resources' in e) errors.push(`extra-detail:${e.distribution}`);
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
