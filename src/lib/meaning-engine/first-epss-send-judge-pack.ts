// 意义引擎第二百一十门 FIRST EPSS 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m78-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 total=434025 为 EPSS 评分记录总数口径，limit=3 是查询量，
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 epss/percentile 明细字段。
import {
  validateFirstEpssCatalogCard,
  type FirstEpssCatalogCard,
} from './first-epss-catalog-card';
import {
  FIRST_EPSS_ENDPOINT,
  type FirstEpssEntry,
} from './first-epss-catalog-draft';
export type FirstEpssSendJudgeState = 'pending' | 'ready';
export type FirstEpssDimState = 'pass' | 'pending' | 'fail';
export interface FirstEpssBaweiDim { dim: string; state: FirstEpssDimState; evidence: string; missing: string | null; }
export interface FirstEpssBaweiInitialVerdict {
  source: 'first-epss'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FirstEpssBaweiDim[]; verdict: FirstEpssDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FirstEpssSendJudgePack {
  kind: 'first-epss-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'first-epss'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: FirstEpssEntry[]; baweiInitial: FirstEpssBaweiInitialVerdict;
}
export function transitionFirstEpssSendJudge(
  from: FirstEpssSendJudgeState, to: FirstEpssSendJudgeState,
): FirstEpssSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`first-epss sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFirstEpssBaweiInitial(
  card: FirstEpssCatalogCard,
): FirstEpssBaweiInitialVerdict {
  const c = validateFirstEpssCatalogCard(card);
  const e = c.entries;
  const dims: FirstEpssBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.first.org 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:FIRST EPSS API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FIRST_EPSS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=434025(接口 total 口径、limit=3 查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,FIRST EPSS 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:FIRST EPSS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'FIRST官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.first.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.cve.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.cve).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.first.org 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'first-epss', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFirstEpssSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FirstEpssSendJudgePack {
  const c = validateFirstEpssCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('first-epss catalog sha256 mismatch');
  }
  const baweiInitial = judgeFirstEpssBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`first-epss bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'first-epss-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionFirstEpssSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'first-epss', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.cve) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FirstEpssCatalogCard };
