// 意义引擎第七十九门 Docker Hub 仓库搜索目录草案核（CMD254·liudi-real-s6d5-1225）
// 侦察真抓:hub.docker.com 官方 v2 search repositories API(无 key),
// query=climate page_size=3;count 1147 为 query=climate 查询口径,
// 样本为第一页三条,非全部仓库明细。容器镜像注册表域,与 crates.io
// Rust 包、npm JS 包、GitHub 仓库不同域。样本只收 repoName/starCount/
// pullCount/isAutomated/isOfficial,不收 short_description/repo_owner;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:CERN
// Open Data 探针 HTTP 200 已被第八十门占用不撞门,MusicBrainz 探针
// HTTP 503,Maven Central q=climate 探针 HTTP 200 仅 2 条未选,
// GitLab projects 探针 HTTP 200 未选,不绕、不取钥匙。
export interface DockerHubRepositoryEntry {
  repoName: string;
  starCount: number;
  pullCount: number;
  isAutomated: boolean;
  isOfficial: boolean;
}
export interface DockerHubRepositoriesCatalogDraft {
  source: 'docker-hub-repositories'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DockerHubRepositoryEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DOCKER_HUB_REPOSITORIES_ENDPOINT = 'https://hub.docker.com/v2/search/repositories/?query=climate&page_size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const REPO_RE = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`docker-hub-repositories ${w} not object`);
  return v as Record<string, unknown>;
}
function nonNegInt(v: unknown, w: string): number {
  if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`docker-hub-repositories ${w} invalid`);
  return v as number;
}
export function parseDockerHubRepositories(jsonText: string, limit = 3): { total: number; entries: DockerHubRepositoryEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('docker-hub-repositories json invalid'); }
  const body = rec(root, 'root');
  const total = body.count;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('docker-hub-repositories total invalid');
  const rows = body.results;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('docker-hub-repositories results missing');
  const entries: DockerHubRepositoryEntry[] = [];
  for (const raw of rows) {
    const row = rec(raw, 'result');
    const repoName = row.repo_name;
    if (typeof repoName !== 'string' || !REPO_RE.test(repoName)) throw new Error('docker-hub-repositories repo_name invalid');
    if (typeof row.is_automated !== 'boolean' || typeof row.is_official !== 'boolean') throw new Error('docker-hub-repositories flags invalid');
    if (entries.length < limit) {
      entries.push({
        repoName,
        starCount: nonNegInt(row.star_count, 'star_count'),
        pullCount: nonNegInt(row.pull_count, 'pull_count'),
        isAutomated: row.is_automated,
        isOfficial: row.is_official,
      });
    }
  }
  return { total: total as number, entries };
}
export function verifyDockerHubRepositoriesCatalogDraft(d: DockerHubRepositoriesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'docker-hub-repositories') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DOCKER_HUB_REPOSITORIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('query=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.repoName));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!REPO_RE.test(e.repoName)) errors.push(`repoName:${e.repoName}`);
    if (!Number.isInteger(e.starCount) || e.starCount < 0) errors.push(`starCount:${e.repoName}`);
    if (!Number.isInteger(e.pullCount) || e.pullCount < 0) errors.push(`pullCount:${e.repoName}`);
    if (typeof e.isAutomated !== 'boolean' || typeof e.isOfficial !== 'boolean') errors.push(`flags:${e.repoName}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
