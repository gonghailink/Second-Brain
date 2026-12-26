// NY Fed 参考利率真读回读校验（CMD254·liudi-real-s2j6-1225）
// 官方端点复抓 HTTP200 1426B sha 与目录卡全等、
// totalResults=6（refRates 数组长度 latest 口径）未漂移；
// 前三条 type/effectiveDate/percentRate/volumeInBillions
// 与目录卡 match 3/3，SOFRAI percentRate/volume 诚实
// null 不垫数；样本不收 percentile/target/average/
// index/revision 明细。
import type { NyfedRefRatesCatalogCard } from './nyfed-ref-rates-catalog-card';
export interface NyfedRefRatesReadbackEntry { type: string; effectiveDate: string; percentRate: number | null; volumeInBillions: number | null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NyfedRefRatesTrueReadback { source: 'nyfed-ref-rates'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: NyfedRefRatesReadbackEntry[]; accepted: false; price: null; }
export function validateNyfedRefRatesTrueReadback(card: NyfedRefRatesCatalogCard, rb: any): NyfedRefRatesTrueReadback {
  if (!rb || rb.source !== 'nyfed-ref-rates' || rb.trueReadback !== 'done') throw new Error('nyfed-ref-rates readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('nyfed-ref-rates readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 6 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nyfed-ref-rates readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.type !== c.type || e.effectiveDate !== c.effectiveDate || e.percentRate !== c.percentRate || e.volumeInBillions !== c.volumeInBillions || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`nyfed-ref-rates readback entry mismatch ${e.type}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nyfed-ref-rates readback accepted/price');
  return rb as NyfedRefRatesTrueReadback;
}
