// Kraken 公开行情真读回读校验（CMD254·liudi-real-s6j4-1225）
// 官方端点复抓 HTTP200 847B，pair 身份 match 3/3；
// 接口未给总数 refetchTotalResults=null 不垫数；
// 价格为实时快照必然漂移，lastPriceDrift 逐条如实登记
// 不藏（SOLUSD -0.07 / XETHZUSD +0.17 / XXBTZUSD +69），
// 非投资建议；样本不收 a/b/c/v/p/t/l/h/o 明细。
import type { KrakenTickerCatalogCard } from './kraken-ticker-catalog-card';
export interface KrakenTickerReadbackEntry { pair: string; askPrice: number; bidPrice: number; lastPrice: number; volume24h: number; trades24h: number; low24h: number; high24h: number; openPrice: number; catalogLastPrice: number; lastPriceDrift: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface KrakenTickerTrueReadback { source: 'kraken-ticker'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: KrakenTickerReadbackEntry[]; accepted: false; price: null; }
export function validateKrakenTickerTrueReadback(card: KrakenTickerCatalogCard, rb: any): KrakenTickerTrueReadback {
  if (!rb || rb.source !== 'kraken-ticker' || rb.trueReadback !== 'done') throw new Error('kraken-ticker readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('kraken-ticker readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !(rb.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('kraken-ticker readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.pair !== c.pair || e.catalogLastPrice !== c.lastPrice || !(e.lastPrice > 0) || !(e.askPrice > 0) || !(e.bidPrice > 0) || !(e.volume24h > 0) || !(e.trades24h > 0) || e.low24h > e.high24h || Math.abs(e.lastPriceDrift - (e.lastPrice - e.catalogLastPrice)) > 1e-6 || Object.keys(e).length !== 15 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`kraken-ticker readback entry mismatch ${e.pair}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('kraken-ticker readback accepted/price');
  return rb as KrakenTickerTrueReadback;
}
