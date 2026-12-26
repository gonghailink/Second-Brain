// 意义引擎第一百五十八门 GitLab 公开项目目录草案核
// (CMD254·liudi-real-s3k16-1225)
// 侦察真抓:GitLab 官方 API v4(无 key),公开项目按
// created_at 升序 per_page=3;响应头未给 x-total,
// totalResults=null 诚实不垫数(公开项目口径、非
// GitLab 全部项目/私有项目)。代码托管项目目录域,
// 与既有 GitHub repos 门不同源、不同端点,非重复门
// 96/138/139/143/145。样本只收 id/name/
// pathWithNamespace/visibility/createdAt/starCount/
// forksCount,不收 description/ssh/http 仓库地址/
// namespace 明细/头像。许可未核、商用不假设,送判/
// 八维/真读恒 pending。候选 Openverse 429 限流、
// OpenBreweryDB 403 拦截、OpenAlex 429 限流、
// Le Systeme Solaire 401 须 key、BoardGameGeek 401
// 须授权、xeno-canto v2 已停用,均未绕、如实留痕。
export interface GitlabEntry {
  id: number; name: string; pathWithNamespace: string;
  visibility: string; createdAt: string; starCount: number;
  forksCount: number;
}
export interface GitlabCatalogDraft {
  source: 'gitlab-projects'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: GitlabEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GITLAB_ENDPOINT = 'https://gitlab.com/api/v4/projects?per_page=3&order_by=created_at&sort=asc&visibility=public';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`gitlab ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`gitlab ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`gitlab ${w} invalid`);
  return v;
}
export function parseGitlab(jsonText: string, limit = 3): { total: number | null; entries: GitlabEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('gitlab json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('gitlab projects empty');
  const entries: GitlabEntry[] = [];
  for (const item of root) {
    const p = rec(item, 'project');
    if (entries.length < limit) entries.push({
      id: num(p.id, 'id'),
      name: str(p.name, 'name'),
      pathWithNamespace: str(p.path_with_namespace, 'pathWithNamespace'),
      visibility: str(p.visibility, 'visibility'),
      createdAt: str(p.created_at, 'createdAt'),
      starCount: num(p.star_count, 'starCount'),
      forksCount: num(p.forks_count, 'forksCount'),
    });
  }
  return { total: null, entries };
}
export function verifyGitlabCatalogDraft(d: GitlabCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'gitlab-projects') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GITLAB_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.pathWithNamespace || e.visibility !== 'public' || !e.createdAt) errors.push(`field:${e.id}`);
    if ('description' in e || 'sshUrl' in e || 'httpUrl' in e || 'namespace' in e || 'avatarUrl' in e) errors.push(`extra-detail:${e.id}`);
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
