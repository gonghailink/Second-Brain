// 意义引擎第三十二门 GitHub 公开仓库目录草案核（CMD254·liudi-real-s3am-1225）
// 侦察真抓:api.github.com 官方(GitHub REST Search,无 key),search/repositories;
// total_count=92 为 language:typescript stars:>50000 查询口径,非全部 GitHub 仓库。
// 开发者代码仓库域,与前三十一门(至 Wikidata 知识图谱)不同域。
// 只做真样本解析+草案卡校验,许可未核(样本 license 字段仅源内)、商用不假设,
// 送判/八维/真读恒 pending。
export interface GithubRepoEntry {
  id: number; fullName: string; language: string;
  stargazersCount: number; licenseSpdx: string;
}
export interface GithubReposCatalogDraft {
  source: 'github-repos'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: GithubRepoEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GITHUB_REPOS_ENDPOINT = 'https://api.github.com/search/repositories?q=language:typescript+stars:%3E50000&sort=stars&order=desc&per_page=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const FULL_NAME_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`github-repos ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseGithubRepos(jsonText: string, limit = 3): { total: number; entries: GithubRepoEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('github-repos json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.total_count !== 'number' || r.total_count < 0) throw new Error('github-repos total_count missing');
  if (r.incomplete_results !== false) throw new Error('github-repos incomplete_results not false');
  if (!Array.isArray(r.items) || r.items.length === 0) throw new Error('github-repos items missing');
  const seen = new Set<number>(); const entries: GithubRepoEntry[] = [];
  for (const raw of r.items) {
    const p = rec(raw, 'items[]');
    if (typeof p.id !== 'number' || !Number.isInteger(p.id) || p.id <= 0) throw new Error('github-repos id invalid');
    if (seen.has(p.id)) throw new Error(`github-repos entry duplicate: ${p.id}`);
    seen.add(p.id);
    if (typeof p.full_name !== 'string' || !FULL_NAME_RE.test(p.full_name)) throw new Error('github-repos full_name invalid');
    if (p.language !== 'TypeScript') throw new Error('github-repos language not TypeScript');
    if (typeof p.stargazers_count !== 'number' || p.stargazers_count <= 50000) throw new Error('github-repos stars not >50000');
    const lic = rec(p.license, 'license');
    if (typeof lic.spdx_id !== 'string' || lic.spdx_id.length === 0) throw new Error('github-repos license spdx missing');
    if (entries.length < limit) entries.push({
      id: p.id, fullName: p.full_name, language: p.language,
      stargazersCount: p.stargazers_count, licenseSpdx: lic.spdx_id,
    });
  }
  return { total: r.total_count, entries };
}
export function verifyGithubReposCatalogDraft(d: GithubReposCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'github-repos') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GITHUB_REPOS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 92) errors.push('totalResults');
  if (!d.totalResultsScope.includes('language:typescript')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!FULL_NAME_RE.test(e.fullName)) errors.push(`fullName:${e.id}`);
    if (e.language !== 'TypeScript') errors.push(`language:${e.id}`);
    if (e.stargazersCount <= 50000) errors.push(`stars:${e.id}`);
    if (!e.licenseSpdx) errors.push(`licenseSpdx:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
