// 意义引擎第一百二十九门 Kraken 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6j3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数，totalResults=null 诚实不垫数，样本为 Ticker pair 查询三对，
// 非全部交易对明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可 unchecked 恒 pending，商用不假设；样本只收
// pair/askPrice/bidPrice/lastPrice/volume24h/trades24h/low24h/high24h/openPrice。
import {
  validateKrakenTickerCatalogCard,
  type KrakenTickerCatalogCard,
} from './kraken-ticker-catalog-card';
import {
  KRAKEN_TICKER_ENDPOINT,
  type KrakenTickerEntry,
} from './kraken-ticker-catalog-draft';
export type KrakenTickerSendJudgeState = 'pending' | 'ready';
export type KrakenTickerDimState = 'pass' | 'pending' | 'fail';
export interface KrakenTickerBaweiDim { dim: string; state: KrakenTickerDimState; evidence: string; missing: string | null; }
export interface KrakenTickerBaweiInitialVerdict {
  source: 'kraken-ticker'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: KrakenTickerBaweiDim[]; verdict: KrakenTickerDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface KrakenTickerSendJudgePack {
  kind: 'kraken-ticker-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'kraken-ticker'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: KrakenTickerEntry[]; baweiInitial: KrakenTickerBaweiInitialVerdict;
}
export function transitionKrakenTickerSendJudge(
  from: KrakenTickerSendJudgeState, to: KrakenTickerSendJudgeState,
): KrakenTickerSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`kraken-ticker sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeKrakenTickerBaweiInitial(
  card: KrakenTickerCatalogCard,
): KrakenTickerBaweiInitialVerdict {
  const c = validateKrakenTickerCatalogCard(card);
  const e = c.entries;
  const dims: KrakenTickerBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.kraken.com 公开 Ticker,运营机构归属未核,不拿域名垫数',
      missing: '待补:Kraken 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === KRAKEN_TICKER_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本三对非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Kraken 公开行情许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Kraken官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.kraken.com/0/public/Ticker') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.pair.length > 0 && x.lastPrice > 0
        && x.volume24h > 0 && x.trades24h > 0 && x.low24h <= x.high24h) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.pair}:${x.lastPrice}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Kraken 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'kraken-ticker', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildKrakenTickerSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): KrakenTickerSendJudgePack {
  const c = validateKrakenTickerCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('kraken-ticker catalog sha256 mismatch');
  }
  const baweiInitial = judgeKrakenTickerBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`kraken-ticker bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'kraken-ticker-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionKrakenTickerSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'kraken-ticker', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.pair}:${x.lastPrice}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { KrakenTickerCatalogCard };
