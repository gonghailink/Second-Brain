// 意义引擎第三十二门 GitHub 公开仓库目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3an-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=92 为 language:typescript stars:>50000 查询口径，非全部 GitHub 仓库；
// 样本无机构归属核查（仓库属各 owner，不拿 api.github.com 托管域名垫数），机构维诚实 pending；
// 样本 licenseSpdx 仅源内字段，许可未核恒 pending，商用不假设。
import {
  validateGithubReposCatalogCard,
  type GithubReposCatalogCard,
} from './github-repos-catalog-card';
import {
  GITHUB_REPOS_ENDPOINT,
  type GithubRepoEntry,
} from './github-repos-catalog-draft';
export type GithubReposSendJudgeState = 'pending' | 'ready';
export type GithubReposDimState = 'pass' | 'pending' | 'fail';
export interface GithubReposBaweiDim { dim: string; state: GithubReposDimState; evidence: string; missing: string | null; }
export interface GithubReposBaweiInitialVerdict {
  source: 'github-repos'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GithubReposBaweiDim[]; verdict: GithubReposDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GithubReposSendJudgePack {
  kind: 'github-repos-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'github-repos'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GithubRepoEntry[]; baweiInitial: GithubReposBaweiInitialVerdict;
}
export function transitionGithubReposSendJudge(
  from: GithubReposSendJudgeState, to: GithubReposSendJudgeState,
): GithubReposSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`github-repos sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGithubReposBaweiInitial(
  card: GithubReposCatalogCard,
): GithubReposBaweiInitialVerdict {
  const c = validateGithubReposCatalogCard(card);
  const e = c.entries;
  const dims: GithubReposBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无记录时间,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本仓库属各 owner,无机构归属官方核查,不拿 api.github.com 托管域名垫数',
      missing: '待补:GitHub 平台/仓库 owner 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GITHUB_REPOS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(language:typescript stars:>50000 查询口径非全部 GitHub 仓库)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '样本 licenseSpdx 仅源内字段,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:GitHub API 条款与各仓库许可再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'GitHub官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.github.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.language === 'TypeScript' && x.stargazersCount > 50000 && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x.fullName)) ? 'pass' : 'fail',
      evidence: `repos=${e.map(x => `${x.fullName}:${x.stargazersCount}★/${x.licenseSpdx}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读仓库原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'github-repos', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGithubReposSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GithubReposSendJudgePack {
  const c = validateGithubReposCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('github-repos catalog sha256 mismatch');
  }
  const baweiInitial = judgeGithubReposBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`github-repos bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'github-repos-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionGithubReposSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'github-repos', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.fullName) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GithubReposCatalogCard };
