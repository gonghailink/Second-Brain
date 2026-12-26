// 意义引擎第六十二门 UN SDG 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6bw-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=17 为 Goal/List includechildren=false 返回数组长度、目标清单
// 口径，样本为前三条，非全部目标明细展开；机构归属未核诚实 pending 不垫数
// （不拿 endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收 description 长文。
import {
  validateUnSdgGoalsCatalogCard,
  type UnSdgGoalsCatalogCard,
} from './un-sdg-goals-catalog-card';
import {
  UN_SDG_GOALS_ENDPOINT,
  type UnSdgGoalEntry,
} from './un-sdg-goals-catalog-draft';
export type UnSdgSendJudgeState = 'pending' | 'ready';
export type UnSdgDimState = 'pass' | 'pending' | 'fail';
export interface UnSdgBaweiDim { dim: string; state: UnSdgDimState; evidence: string; missing: string | null; }
export interface UnSdgBaweiInitialVerdict {
  source: 'un-sdg-goals'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UnSdgBaweiDim[]; verdict: UnSdgDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UnSdgSendJudgePack {
  kind: 'un-sdg-goals-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'un-sdg-goals'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UnSdgGoalEntry[]; baweiInitial: UnSdgBaweiInitialVerdict;
}
export function transitionUnSdgSendJudge(
  from: UnSdgSendJudgeState, to: UnSdgSendJudgeState,
): UnSdgSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`un-sdg-goals sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUnSdgBaweiInitial(
  card: UnSdgGoalsCatalogCard,
): UnSdgBaweiInitialVerdict {
  const c = validateUnSdgGoalsCatalogCard(card);
  const e = c.entries;
  const dims: UnSdgBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 unstats.un.org 官方 SDG API,运营机构归属未核,不拿域名垫数',
      missing: '待补:UN SDG API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UN_SDG_GOALS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(Goal/List 数组长度清单口径,样本前三条非全部目标明细展开)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,SDG 目标目录再分发/商用许可未核,不冒充商用可',
      missing: '待补:UN SDG 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UN官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://unstats.un.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.code)
        && !!x.title
        && x.uri === `/v1/sdg/Goal/${x.code}`
        && !('description' in x)) ? 'pass' : 'fail',
      evidence: `goalCodes=${e.map(x => x.code).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 UN SDG 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'un-sdg-goals', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUnSdgSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UnSdgSendJudgePack {
  const c = validateUnSdgGoalsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('un-sdg-goals catalog sha256 mismatch');
  }
  const baweiInitial = judgeUnSdgBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`un-sdg-goals bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'un-sdg-goals-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionUnSdgSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'un-sdg-goals', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.code) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UnSdgGoalsCatalogCard };
