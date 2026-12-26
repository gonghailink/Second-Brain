// 意义引擎第七十四门 NOAA SWPC 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1c8-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=66 为 alerts.json 数组长度当前警报清单口径，样本为前三条，
// 非全部警报明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本不收 message 正文。
import {
  validateSwpcCatalogCard,
  type SwpcCatalogCard,
} from './swpc-alerts-catalog-card';
import {
  SWPC_ENDPOINT,
  type SwpcEntry,
} from './swpc-alerts-catalog-draft';
export type SwpcSendJudgeState = 'pending' | 'ready';
export type SwpcDimState = 'pass' | 'pending' | 'fail';
export interface SwpcBaweiDim { dim: string; state: SwpcDimState; evidence: string; missing: string | null; }
export interface SwpcBaweiInitialVerdict {
  source: 'swpc-alerts'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: SwpcBaweiDim[]; verdict: SwpcDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface SwpcSendJudgePack {
  kind: 'swpc-alerts-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'swpc-alerts'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: SwpcEntry[]; baweiInitial: SwpcBaweiInitialVerdict;
}
export function transitionSwpcSendJudge(
  from: SwpcSendJudgeState, to: SwpcSendJudgeState,
): SwpcSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`swpc sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeSwpcBaweiInitial(
  card: SwpcCatalogCard,
): SwpcBaweiInitialVerdict {
  const c = validateSwpcCatalogCard(card);
  const e = c.entries;
  const dims: SwpcBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 services.swpc.noaa.gov 官方 JSON,运营机构归属未核,不拿域名垫数',
      missing: '待补:NOAA SWPC 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === SWPC_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(alerts.json 数组长度当前警报清单口径,样本前三条非全部警报明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 JSON,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:SWPC 警报数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'SWPC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://services.swpc.noaa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Z0-9]{3,8}$/.test(x.productId)
        && /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/.test(x.issueDatetime)
        && Number.isInteger(x.messageChars)
        && x.messageChars > 0
        && !('message' in x)) ? 'pass' : 'fail',
      evidence: `productIds=${e.map(x => x.productId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 SWPC 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'swpc-alerts', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildSwpcSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): SwpcSendJudgePack {
  const c = validateSwpcCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('swpc catalog sha256 mismatch');
  }
  const baweiInitial = judgeSwpcBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`swpc bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'swpc-alerts-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionSwpcSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'swpc-alerts', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.productId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { SwpcCatalogCard };
