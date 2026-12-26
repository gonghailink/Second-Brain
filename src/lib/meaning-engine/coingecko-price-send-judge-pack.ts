// 意义引擎第四十三门 CoinGecko 加密资产价格目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6ay-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应不回总数 totalResults=null 不垫数，非全部加密资产；价格为抓取时刻快照，
// 非投资建议；样本条目无机构字段，机构归属诚实 pending 不垫数；许可未核恒 pending，商用不假设。
import {
  validateCoingeckoPriceCatalogCard,
  type CoingeckoPriceCatalogCard,
} from './coingecko-price-catalog-card';
import {
  COINGECKO_PRICE_ENDPOINT,
  type CoingeckoPriceEntry,
} from './coingecko-price-catalog-draft';
export type CoingeckoPriceSendJudgeState = 'pending' | 'ready';
export type CoingeckoPriceDimState = 'pass' | 'pending' | 'fail';
export interface CoingeckoPriceBaweiDim { dim: string; state: CoingeckoPriceDimState; evidence: string; missing: string | null; }
export interface CoingeckoPriceBaweiInitialVerdict {
  source: 'coingecko-price'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CoingeckoPriceBaweiDim[]; verdict: CoingeckoPriceDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CoingeckoPriceSendJudgePack {
  kind: 'coingecko-price-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'coingecko-price'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CoingeckoPriceEntry[]; baweiInitial: CoingeckoPriceBaweiInitialVerdict;
}
export function transitionCoingeckoPriceSendJudge(
  from: CoingeckoPriceSendJudgeState, to: CoingeckoPriceSendJudgeState,
): CoingeckoPriceSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`coingecko-price sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCoingeckoPriceBaweiInitial(
  card: CoingeckoPriceCatalogCard,
): CoingeckoPriceBaweiInitialVerdict {
  const c = validateCoingeckoPriceCatalogCard(card);
  const e = c.entries;
  const dims: CoingeckoPriceBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(价格为抓取时刻快照,lastUpdatedAt 逐条登记,非投资建议)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 coinId/usd/市值/24h量/24h涨跌/lastUpdatedAt,无机构字段,不拿 api.coingecko.com 托管域名垫数',
      missing: '待补:CoinGecko 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === COINGECKO_PRICE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(响应不回总数非全部加密资产)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:CoinGecko 价格数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CoinGecko官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.coingecko.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9-]+$/.test(x.coinId) && x.usd > 0 && x.usdMarketCap > 0 && x.usd24hVol > 0 && Number.isFinite(x.usd24hChange)) ? 'pass' : 'fail',
      evidence: `coins=${e.map(x => `${x.coinId}:$${x.usd}:${x.usd24hChange >= 0 ? '+' : ''}${x.usd24hChange.toFixed(3)}%`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读价格原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'coingecko-price', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCoingeckoPriceSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CoingeckoPriceSendJudgePack {
  const c = validateCoingeckoPriceCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('coingecko-price catalog sha256 mismatch');
  }
  const baweiInitial = judgeCoingeckoPriceBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`coingecko-price bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'coingecko-price-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCoingeckoPriceSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'coingecko-price', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.coinId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CoingeckoPriceCatalogCard };
