// CoinGecko 加密资产价格真读回读校验（CMD254·liudi-real-s6az-1225）
// 逐 coinId 官方 api.coingecko.com/api/v3/simple/price 真抓 3/3
// HTTP200，coinId 身份 match 3/3；价格为实时快照必然漂移，
// usdDrift 逐条如实登记不藏（bitcoin -27 / ethereum +2.51 /
// solana +0.07），非投资建议。
import type { CoingeckoPriceCatalogCard } from './coingecko-price-catalog-card';
export interface CoingeckoPriceReadbackEntry { coinId: string; usd: number; usdMarketCap: number; usd24hVol: number; usd24hChange: number; lastUpdatedAt: number; catalogUsd: number; usdDrift: number; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface CoingeckoPriceTrueReadback { source: 'coingecko-price'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: CoingeckoPriceReadbackEntry[]; accepted: false; price: null; }
export function validateCoingeckoPriceTrueReadback(card: CoingeckoPriceCatalogCard, rb: any): CoingeckoPriceTrueReadback {
  if (!rb || rb.source !== 'coingecko-price' || rb.trueReadback !== 'done') throw new Error('coingecko readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('coingecko readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('coingecko readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.coinId !== c.coinId || e.catalogUsd !== c.usd || !(e.usd > 0) || !(e.usdMarketCap > 0) || !(e.usd24hVol > 0) || !Number.isFinite(e.usd24hChange) || Math.abs(e.usdDrift - (e.usd - e.catalogUsd)) > 1e-6 || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`coingecko readback entry mismatch ${e.coinId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('coingecko readback accepted/price');
  return rb as CoingeckoPriceTrueReadback;
}
