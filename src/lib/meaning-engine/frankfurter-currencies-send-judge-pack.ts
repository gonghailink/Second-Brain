// 意义引擎第九十九门 Frankfurter 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6f7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=30 为 currencies 清单键数、全量返回映射口径，样本为清单
// 前三条，非全部货币明细/汇率；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；样本只收 code/name。
import {
  validateFrankfurterCurrenciesCatalogCard,
  type FrankfurterCurrenciesCatalogCard,
} from './frankfurter-currencies-catalog-card';
import {
  FRANKFURTER_CURRENCIES_ENDPOINT,
  type FrankfurterCurrencyEntry,
} from './frankfurter-currencies-catalog-draft';
export type FrankfurterCurrenciesSendJudgeState = 'pending' | 'ready';
export type FrankfurterCurrenciesDimState = 'pass' | 'pending' | 'fail';
export interface FrankfurterCurrenciesBaweiDim { dim: string; state: FrankfurterCurrenciesDimState; evidence: string; missing: string | null; }
export interface FrankfurterCurrenciesBaweiInitialVerdict {
  source: 'frankfurter-currencies'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FrankfurterCurrenciesBaweiDim[]; verdict: FrankfurterCurrenciesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FrankfurterCurrenciesSendJudgePack {
  kind: 'frankfurter-currencies-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'frankfurter-currencies'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: FrankfurterCurrencyEntry[]; baweiInitial: FrankfurterCurrenciesBaweiInitialVerdict;
}
export function transitionFrankfurterCurrenciesSendJudge(
  from: FrankfurterCurrenciesSendJudgeState, to: FrankfurterCurrenciesSendJudgeState,
): FrankfurterCurrenciesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`frankfurter-currencies sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFrankfurterCurrenciesBaweiInitial(
  card: FrankfurterCurrenciesCatalogCard,
): FrankfurterCurrenciesBaweiInitialVerdict {
  const c = validateFrankfurterCurrenciesCatalogCard(card);
  const e = c.entries;
  const dims: FrankfurterCurrenciesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.frankfurter.dev 官方 v1 currencies API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Frankfurter 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FRANKFURTER_CURRENCIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(currencies 清单键数口径,样本清单前三条非全部货币明细/汇率)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Frankfurter 许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Frankfurter官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.frankfurter.dev/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Z]{3}$/.test(x.code) && x.name.length > 0) ? 'pass' : 'fail',
      evidence: `codes=${e.map(x => x.code).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Frankfurter 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'frankfurter-currencies', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFrankfurterCurrenciesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FrankfurterCurrenciesSendJudgePack {
  const c = validateFrankfurterCurrenciesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('frankfurter-currencies catalog sha256 mismatch');
  }
  const baweiInitial = judgeFrankfurterCurrenciesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`frankfurter-currencies bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'frankfurter-currencies-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionFrankfurterCurrenciesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'frankfurter-currencies', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.code) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FrankfurterCurrenciesCatalogCard };
