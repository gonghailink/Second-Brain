// Coinpaprika 币目录 真读回读校验（CMD254·liudi-real-s6k74-1225）
// 复抓官方 api.coinpaprika.com/v1/coins，HTTP200
// 7659915B，目录卡 7659879B，sha 异系活数据漂移
// （币表尾部变动，数组长两抓均 63151），
// id/name/symbol match 3/3，样本前三；裸数组接口
// 未给总数字段 refetchTotalResults=null 不垫数，
// /v1/coins 口径、非 Coinpaprika 全集，不收
// rank/is_new/is_active/type 明细。
import type { CoinpaprikaCoinsCatalogCard } from './coinpaprika-coins-catalog-card';
export interface CoinpaprikaCoinsReadbackEntry { id: string; name: string; symbol: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CoinpaprikaCoinsTrueReadback { source: 'coinpaprika-coins'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: CoinpaprikaCoinsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateCoinpaprikaCoinsTrueReadback(card: CoinpaprikaCoinsCatalogCard, rb: any): CoinpaprikaCoinsTrueReadback {
  if (!rb || rb.source !== 'coinpaprika-coins' || rb.trueReadback !== 'done') throw new Error('coinpaprika-coins readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('coinpaprika-coins readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 7659915 || rb.refetchSha256 !== '42d4ce8ab30e7d21a1f0880aa583ea0d41a3d3677ffaec320563d9f49fbb6a5e' || rb.refetchSha256 === card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('coinpaprika-coins readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.symbol !== c.symbol || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`coinpaprika-coins readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('/v1/coins query scope') || !String(rb.note).includes('not whole Coinpaprika corpus') || !String(rb.note).includes('id/name/symbol only') || !String(rb.note).includes('array length 63151')) throw new Error('coinpaprika-coins readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('coinpaprika-coins readback accepted/price');
  return rb as CoinpaprikaCoinsTrueReadback;
}
