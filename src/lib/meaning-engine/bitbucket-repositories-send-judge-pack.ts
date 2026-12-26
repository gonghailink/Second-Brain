// 意义引擎第一百六十七门 Bitbucket 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m25-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 size=406，明标 atlassian 工作区公开仓库口径、非 Bitbucket
// 全集，样本前三非全部明细；机构归属未核诚实 pending 不垫数；许可
// unchecked 恒 pending，商用不假设；样本不收 description/links/owner/website。
import {
  validateBitbucketRepositoriesCatalogCard,
  type BitbucketRepositoriesCatalogCard,
} from './bitbucket-repositories-catalog-card';
import {
  BITBUCKET_REPOSITORIES_ENDPOINT,
  type BitbucketRepositoriesEntry,
} from './bitbucket-repositories-catalog-draft';
export type BitbucketRepositoriesSendJudgeState = 'pending' | 'ready';
export type BitbucketRepositoriesDimState = 'pass' | 'pending' | 'fail';
export interface BitbucketRepositoriesBaweiDim { dim: string; state: BitbucketRepositoriesDimState; evidence: string; missing: string | null; }
export interface BitbucketRepositoriesBaweiInitialVerdict {
  source: 'bitbucket-repositories'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: BitbucketRepositoriesBaweiDim[]; verdict: BitbucketRepositoriesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface BitbucketRepositoriesSendJudgePack {
  kind: 'bitbucket-repositories-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'bitbucket-repositories'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: BitbucketRepositoriesEntry[]; baweiInitial: BitbucketRepositoriesBaweiInitialVerdict;
}
export function transitionBitbucketRepositoriesSendJudge(
  from: BitbucketRepositoriesSendJudgeState, to: BitbucketRepositoriesSendJudgeState,
): BitbucketRepositoriesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`bitbucket-repositories sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeBitbucketRepositoriesBaweiInitial(
  card: BitbucketRepositoriesCatalogCard,
): BitbucketRepositoriesBaweiInitialVerdict {
  const c = validateBitbucketRepositoriesCatalogCard(card);
  const e = c.entries;
  const dims: BitbucketRepositoriesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.bitbucket.org 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Bitbucket 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === BITBUCKET_REPOSITORIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=406(atlassian 工作区公开仓库口径、非 Bitbucket 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,Bitbucket 仓库元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Bitbucket 仓库元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Bitbucket官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.bitbucket.org/2.0/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.fullName.startsWith('atlassian/')) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.fullName).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Bitbucket 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'bitbucket-repositories', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildBitbucketRepositoriesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): BitbucketRepositoriesSendJudgePack {
  const c = validateBitbucketRepositoriesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('bitbucket-repositories catalog sha256 mismatch');
  }
  const baweiInitial = judgeBitbucketRepositoriesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`bitbucket-repositories bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'bitbucket-repositories-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionBitbucketRepositoriesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'bitbucket-repositories', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 406, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.fullName) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { BitbucketRepositoriesCatalogCard };
