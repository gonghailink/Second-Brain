// GVP 全新世火山目录真读回读校验（CMD254·liudi-real-s1m14-1225）
// 复抓官方 WFS Holocene_Volcanoes maxFeatures=3，HTTP200 6527B，
// 与目录卡 6524B sha 不同：逐件对版漂移仅 feature fid 与
// timeStamp，properties/geometry 全等；身份
// volcanoNumber/name/primaryType/country/region match 3/3。
// totalResults=1206 为 totalFeatures 全新世火山图层口径，
// 样本前三条非全部明细，不收 geometry/经纬度/高程/喷发史。
import type { GvpCatalogCard } from './gvp-volcanoes-catalog-card';
export interface GvpReadbackEntry { volcanoNumber: number; name: string; primaryType: string; country: string; region: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GvpTrueReadback { source: 'gvp-volcanoes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GvpReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateGvpTrueReadback(card: GvpCatalogCard, rb: any): GvpTrueReadback {
  if (!rb || rb.source !== 'gvp-volcanoes' || rb.trueReadback !== 'done') throw new Error('gvp readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('gvp readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 1206 || rb.refetchBytes !== 6527 || rb.refetchSha256 !== 'fe2726dad7dd51f667909416173027cd8edbe9cc863a214bfab2d127af4ef26a' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('gvp readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.volcanoNumber !== c.volcanoNumber || e.name !== c.name || e.primaryType !== c.primaryType || e.country !== c.country || e.region !== c.region || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`gvp readback entry mismatch ${e.volcanoNumber}`);
  });
  if (!String(rb.note).includes('totalResults=1206') || !String(rb.note).includes('fid/timeStamp') || !String(rb.note).includes('properties identical')) throw new Error('gvp readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('gvp readback accepted/price');
  return rb as GvpTrueReadback;
}
