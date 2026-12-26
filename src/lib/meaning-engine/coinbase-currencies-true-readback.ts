// Coinbase 货币目录真读回读校验（CMD254·liudi-real-s6k15-1225）
// 复抓官方端点 /v2/currencies HTTP200 9676B，sha 与目录卡全等无漂移，
// 身份 id/name/minSize match 3/3，数组172条本次响应口径；
// 接口未给总数字段 totalResults=null 不垫数。
import type { CoinbaseCurrenciesCatalogCard } from './coinbase-currencies-catalog-card';
export interface CoinbaseReadbackEntry { id: string; name: string; minSize: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CoinbaseTrueReadback { source: 'coinbase-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: CoinbaseReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateCoinbaseTrueReadback(card: CoinbaseCurrenciesCatalogCard, rb: any): CoinbaseTrueReadback {
  if (!rb || rb.source !== 'coinbase-currencies' || rb.trueReadback !== 'done') throw new Error('coinbase readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('coinbase readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 9676 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('coinbase readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.minSize !== c.minSize || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`coinbase readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null')) throw new Error('coinbase readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('coinbase readback accepted/price');
  return rb as CoinbaseTrueReadback;
}
