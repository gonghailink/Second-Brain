// NYC 311 服务请求真读回读校验（CMD254·liudi-real-s2k5-1225）
// 按 unique_key in 三键复抓官方端点 HTTP200 2580B，身份 match 3/3；
// 列表接口未给总数 totalResults=null 不垫数；样本只收
// uniqueKey/agency/complaintType/status/borough，不收地址明细。
import type { Nyc311CatalogCard } from './nyc311-requests-catalog-card';
export interface Nyc311ReadbackEntry { uniqueKey: string; agency: string; complaintType: string; status: string; borough: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface Nyc311TrueReadback { source: 'nyc311-requests'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: Nyc311ReadbackEntry[]; accepted: false; price: null; }
export function validateNyc311TrueReadback(card: Nyc311CatalogCard, rb: any): Nyc311TrueReadback {
  if (!rb || rb.source !== 'nyc311-requests' || rb.trueReadback !== 'done') throw new Error('nyc311 readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nyc311 readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 2580 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nyc311 readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.uniqueKey !== c.uniqueKey || e.agency !== c.agency || e.complaintType !== c.complaintType || e.status !== c.status || e.borough !== c.borough || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nyc311 readback entry mismatch ${e.uniqueKey}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nyc311 readback accepted/price');
  return rb as Nyc311TrueReadback;
}
