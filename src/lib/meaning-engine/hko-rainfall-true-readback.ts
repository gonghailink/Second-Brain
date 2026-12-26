// HKO 香港天文台实时雨量真读回读校验（CMD254·liudi-real-s3k30-1225）
// 复抓官方 API weather.php?dataType=rhrread&lang=en，HTTP200 3109B，
// sha 与目录卡全等无漂移；place/unit/max/main match 3/3。
// totalResults=null 接口未给总数不垫数、非雨量全集，本次实查 18 区，
// 样本前三非全部明细，不收 temperature/humidity/uvindex/warningMessage。
import type { HkoRainfallCatalogCard } from './hko-rainfall-catalog-card';
export interface HkoRainfallReadbackEntry { place: string; unit: string; max: number; main: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HkoRainfallTrueReadback { source: 'hko-rainfall'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: HkoRainfallReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateHkoRainfallTrueReadback(card: HkoRainfallCatalogCard, rb: any): HkoRainfallTrueReadback {
  if (!rb || rb.source !== 'hko-rainfall' || rb.trueReadback !== 'done') throw new Error('hko-rainfall readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('hko-rainfall readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 3109 || rb.refetchSha256 !== '08617e4a43c9410e702ab9a9e512f9b3d2ffa37b818b2d49ab1c46e5d18e482f' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hko-rainfall readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.place !== c.place || e.unit !== c.unit || e.max !== c.max || e.main !== c.main || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`hko-rainfall readback entry mismatch ${e.place}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not HKO rainfall whole set')) throw new Error('hko-rainfall readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('hko-rainfall readback accepted/price');
  return rb as HkoRainfallTrueReadback;
}
