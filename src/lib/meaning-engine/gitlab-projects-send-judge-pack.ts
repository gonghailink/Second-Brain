// 意义引擎第一百五十八门 GitLab 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k17-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应头未给 x-total，totalResults=null 诚实不垫数（公开项目口径），
// 样本前三条非全部明细；机构归属未核诚实 pending 不垫数；许可 unchecked
// 恒 pending，商用不假设；样本不收 description/仓库地址/namespace/头像。
import {
  validateGitlabCatalogCard,
  type GitlabCatalogCard,
} from './gitlab-projects-catalog-card';
import {
  GITLAB_ENDPOINT,
  type GitlabEntry,
} from './gitlab-projects-catalog-draft';
export type GitlabSendJudgeState = 'pending' | 'ready';
export type GitlabDimState = 'pass' | 'pending' | 'fail';
export interface GitlabBaweiDim { dim: string; state: GitlabDimState; evidence: string; missing: string | null; }
export interface GitlabBaweiInitialVerdict {
  source: 'gitlab-projects'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GitlabBaweiDim[]; verdict: GitlabDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GitlabSendJudgePack {
  kind: 'gitlab-projects-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'gitlab-projects'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GitlabEntry[]; baweiInitial: GitlabBaweiInitialVerdict;
}
export function transitionGitlabSendJudge(
  from: GitlabSendJudgeState, to: GitlabSendJudgeState,
): GitlabSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`gitlab-projects sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGitlabBaweiInitial(
  card: GitlabCatalogCard,
): GitlabBaweiInitialVerdict {
  const c = validateGitlabCatalogCard(card);
  const e = c.entries;
  const dims: GitlabBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 gitlab.com 官方 API v4,运营机构归属未核,不拿域名垫数',
      missing: '待补:GitLab 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GITLAB_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(响应头无 x-total,公开项目口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,公开项目元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:GitLab 项目元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'GitLab官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://gitlab.com/api/v4/projects') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id > 0
        && x.name.length > 0 && x.pathWithNamespace.length > 0 && x.visibility === 'public') ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.pathWithNamespace}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 GitLab 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'gitlab-projects', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGitlabSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GitlabSendJudgePack {
  const c = validateGitlabCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('gitlab-projects catalog sha256 mismatch');
  }
  const baweiInitial = judgeGitlabBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`gitlab-projects bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'gitlab-projects-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionGitlabSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'gitlab-projects', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.pathWithNamespace}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GitlabCatalogCard };
