// USGS 水文站流量真读回读校验（CMD254·liudi-real-s2m34-1225）
// 复抓官方 NWIS Instantaneous Values 三站查询，HTTP200 5,455B
// 同字节，sha 差仅 queryInfo requestDT/requestId 元数据；
// siteName/siteCode/variableCode/latestValue/latestDateTime
// match 3/3。totalResults=null 接口未给总数不垫数、非 NWIS
// 全集，本次实查 3 条 timeSeries 样本前三非全部明细，不收
// geoLocation/qualifiers/method/queryInfo；最新数据 provisional。
import type { UsgsWaterStreamflowCatalogCard } from './usgs-water-streamflow-catalog-card';
export interface UsgsWaterStreamflowReadbackEntry { siteName: string; siteCode: string; variableCode: string; latestValue: string; latestDateTime: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface UsgsWaterStreamflowTrueReadback { source: 'usgs-water-streamflow'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: UsgsWaterStreamflowReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateUsgsWaterStreamflowTrueReadback(card: UsgsWaterStreamflowCatalogCard, rb: any): UsgsWaterStreamflowTrueReadback {
  if (!rb || rb.source !== 'usgs-water-streamflow' || rb.trueReadback !== 'done') throw new Error('usgs-water-streamflow readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('usgs-water-streamflow readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 5455 || rb.refetchSha256 !== 'a2dc566541d35de0c8c7c90042f742e3042664ef6324aabe7008b2275b7d6119' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('usgs-water-streamflow readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.siteName !== c.siteName || e.siteCode !== c.siteCode || e.variableCode !== c.variableCode || e.latestValue !== c.latestValue || e.latestDateTime !== c.latestDateTime || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`usgs-water-streamflow readback entry mismatch ${e.siteCode}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('match 3/3') || !String(rb.note).includes('not NWIS whole set') || !String(rb.note).includes('provisional')) throw new Error('usgs-water-streamflow readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('usgs-water-streamflow readback accepted/price');
  return rb as UsgsWaterStreamflowTrueReadback;
}
