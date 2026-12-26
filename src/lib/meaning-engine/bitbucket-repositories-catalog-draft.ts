// 意义引擎第一百六十七门 Bitbucket 公开仓库目录
// 草案核(CMD254·liudi-real-s2m24-1225)
// 侦察真抓:Bitbucket 官方 API(无 key),
// 2.0/repositories/atlassian?pagelen=3;接口明示
// size=406,明标 atlassian 工作区公开仓库口径、非
// Bitbucket 全集,样本前三非全部明细。代码托管仓库
// 目录域,与既有 GitHub repos/GitLab projects 不同源,
// 已查实盘 161 件草案避重、避重复门 96/138/139/
// 143/145。样本只收 fullName/slug/language,不收
// description/links/owner/website;许可未核、商用不
// 假设,送判/八维/真读恒 pending。候选 StackExchange
// 429 限流、OpenBreweryDB 403 拦截、Art Institute
// of Chicago 连接失败,均未绕、如实留痕。
export interface BitbucketRepositoriesEntry {
  fullName: string;
  slug: string;
  language: string;
}
export interface BitbucketRepositoriesCatalogDraft {
  source: 'bitbucket-repositories'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: BitbucketRepositoriesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const BITBUCKET_REPOSITORIES_ENDPOINT = 'https://api.bitbucket.org/2.0/repositories/atlassian?pagelen=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseBitbucketRepositories(jsonText: string, limit = 3): { total: number | null; entries: BitbucketRepositoriesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('bitbucket-repositories json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('bitbucket-repositories root invalid');
  const r = root as Record<string, unknown>;
  const total = r.size;
  if (typeof total !== 'number' || !Number.isFinite(total) || total < 0) throw new Error('bitbucket-repositories total invalid');
  const values = r.values;
  if (!Array.isArray(values) || values.length === 0) throw new Error('bitbucket-repositories values empty');
  const entries: BitbucketRepositoriesEntry[] = [];
  for (const item of values) {
    if (!item || typeof item !== 'object') throw new Error('bitbucket-repositories entry invalid');
    const v = item as Record<string, unknown>;
    if (typeof v.full_name !== 'string' || v.full_name.length === 0) throw new Error('bitbucket-repositories full_name invalid');
    if (typeof v.slug !== 'string' || v.slug.length === 0) throw new Error('bitbucket-repositories slug invalid');
    if (typeof v.language !== 'string') throw new Error('bitbucket-repositories language invalid');
    if (entries.length < limit) entries.push({ fullName: v.full_name, slug: v.slug, language: v.language });
  }
  return { total, entries };
}
export function verifyBitbucketRepositoriesCatalogDraft(d: BitbucketRepositoriesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'bitbucket-repositories') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== BITBUCKET_REPOSITORIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 406) errors.push('totalResults');
  if (!d.totalResultsScope.includes('atlassian')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.fullName));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.fullName || !e.slug || typeof e.language !== 'string') errors.push(`field:${e.fullName}`);
    if ('description' in e || 'links' in e || 'owner' in e || 'website' in e) errors.push(`extra-detail:${e.fullName}`);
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
