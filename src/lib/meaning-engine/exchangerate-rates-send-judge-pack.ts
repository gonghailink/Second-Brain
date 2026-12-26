// 意义引擎第一百四十一门 ExchangeRate 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2k8-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=166 为 latest/USD rates 键数口径，样本前三币种非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设。
import {
  validateExchangerateRatesCatalogCard,
  type ExchangerateRatesCatalogCard,
} from './exchangerate-rates-catalog-card';
import {
  EXCHANGERATE_ENDPOINT,
  type ExchangerateEntry,
} from './exchangerate-rates-catalog-draft';
export type ExchangerateRatesSendJudgeState = 'pending' | 'ready';
export type ExchangerateRatesDimState = 'pass' | 'pending' | 'fail';
export interface ExchangerateRatesBaweiDim { dim: string; state: ExchangerateRatesDimState; evidence: string; missing: string | null; }
export interface ExchangerateRatesBaweiInitialVerdict {
  source: 'exchangerate-rates'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ExchangerateRatesBaweiDim[]; verdict: ExchangerateRatesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ExchangerateRatesSendJudgePack {
  kind: 'exchangerate-rates-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'exchangerate-rates'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ExchangerateEntry[]; baweiInitial: ExchangerateRatesBaweiInitialVerdict;
}
export function transitionExchangerateRatesSendJudge(
  from: ExchangerateRatesSendJudgeState, to: ExchangerateRatesSendJudgeState,
): ExchangerateRatesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`exchangerate-rates sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeExchangerateRatesBaweiInitial(
  card: ExchangerateRatesCatalogCard,
): ExchangerateRatesBaweiInitialVerdict {
  const c = validateExchangerateRatesCatalogCard(card);
  const e = c.entries;
  const dims: ExchangerateRatesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 open.er-api.com 官方 open 端点,运营机构归属未核,不拿域名垫数',
      missing: '待补:ExchangeRate-API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EXCHANGERATE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} baseCode=${c.baseCode} totalResults=${c.totalResults}(latest/USD rates 键数口径,样本前三币种非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,汇率数据许可/再分发口径未核,不作商用假设',
      missing: '待补:ExchangeRate-API 许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ExchangeRate官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://open.er-api.com/v6/latest/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e[0].code === 'USD' && e[0].rate === 1
        && e.every(x => /^[A-Z]{3}$/.test(x.code) && x.rate > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.code}:${x.rate}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ExchangeRate 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'exchangerate-rates', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildExchangerateRatesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ExchangerateRatesSendJudgePack {
  const c = validateExchangerateRatesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('exchangerate-rates catalog sha256 mismatch');
  }
  const baweiInitial = judgeExchangerateRatesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`exchangerate-rates bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'exchangerate-rates-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionExchangerateRatesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'exchangerate-rates', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.code}:${x.rate}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ExchangerateRatesCatalogCard };
