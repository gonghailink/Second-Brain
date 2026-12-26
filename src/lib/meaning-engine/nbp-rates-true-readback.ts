// NBP 汇率表 A 真读回读校验（CMD254·liudi-real-s1m75-1225）
// 复抓 api.nbp.pl exchangerates/tables/A/?format=json
// HTTP200 1955B，sha256 与目录卡全等无漂移，
// code/currency match 3/3。接口未给总数字段，
// refetchTotalResults=null 不垫数，rates 数组长 32
// 为抓取口径、tables/A 口径非 NBP 全集，
// 不收 mid 明细。
import type { NbpRatesCatalogCard } from './nbp-rates-catalog-card';
export interface NbpRatesReadbackEntry { code: string; currency: string; httpStatus: number; match: boolean; }
export interface NbpRatesTrueReadback { source: 'nbp-rates'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NbpRatesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateNbpRatesTrueReadback(card: NbpRatesCatalogCard, rb: any): NbpRatesTrueReadback {
  if (!rb || rb.source !== 'nbp-rates' || rb.trueReadback !== 'done') throw new Error('nbp-rates readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nbp-rates readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 1955 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nbp-rates readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.currency !== c.currency || Object.keys(e).length !== 4 || e.match !== true || e.httpStatus !== 200) throw new Error(`nbp-rates readback entry mismatch ${e.code}`);
  });
  if (!String(rb.note).includes('tables/A query scope') || !String(rb.note).includes('not whole NBP') || !String(rb.note).includes('code/currency only') || !String(rb.note).includes('identical to catalog')) throw new Error('nbp-rates readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('nbp-rates readback accepted/price');
  return rb as NbpRatesTrueReadback;
}
