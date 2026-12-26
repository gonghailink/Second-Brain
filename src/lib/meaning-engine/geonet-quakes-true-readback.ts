// GeoNet 地震真读回读校验（CMD254·liudi-real-s1m39-1225）
// 复抓官方 quake?MMI=4，HTTP200 28,320B，sha 与目录卡
// 全等无漂移，publicID/time/locality match 3/3，实查
// features 100 条；接口未给总数字段
// refetchTotalResults=null 不垫数，MMI=4 检索口径、
// 非 GeoNet 全集，样本前三非全部明细，只收
// publicID/time/magnitude/mmi/locality，不收
// geometry/depth/quality 明细。
import type { GeonetQuakesCatalogCard } from './geonet-quakes-catalog-card';
export interface GeonetQuakesReadbackEntry { publicID: string; time: string; locality: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GeonetQuakesTrueReadback { source: 'geonet-quakes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchObservedFeatures: 100; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GeonetQuakesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateGeonetQuakesTrueReadback(card: GeonetQuakesCatalogCard, rb: any): GeonetQuakesTrueReadback {
  if (!rb || rb.source !== 'geonet-quakes' || rb.trueReadback !== 'done') throw new Error('geonet-quakes readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('geonet-quakes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchObservedFeatures !== 100 || rb.refetchBytes !== 28320 || rb.refetchSha256 !== '5832283689a006745cf194dc2bb8246c2c6d990cffe5e2a47107af6808b0b786' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('geonet-quakes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.publicID !== c.publicID || e.time !== c.time || e.locality !== c.locality || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`geonet-quakes readback entry mismatch ${e.publicID}`);
  });
  if (!String(rb.note).includes('MMI=4') || !String(rb.note).includes('not whole GeoNet') || !String(rb.note).includes('publicID/time/magnitude/mmi/locality only')) throw new Error('geonet-quakes readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('geonet-quakes readback accepted/price');
  return rb as GeonetQuakesTrueReadback;
}
