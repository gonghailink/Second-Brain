// OSRM 驾车路由真读回读校验（CMD254·liudi-real-s2m46-1225）
// 复抓官方演示 route/v1/driving 柏林三点，HTTP200 898B，
// sha 与目录卡全等无漂移，name/lng/lat match 3/3；
// 接口未给总数字段 refetchTotalResults=null 不垫数，
// 样本为三点路由 waypoints 三条、非全球路网全集，
// 不收 hint/geometry/legs 明细。
import type { OsrmRouteDrivingCatalogCard } from './osrm-route-driving-catalog-card';
export interface OsrmRouteDrivingReadbackEntry { name: string; lng: number; lat: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OsrmRouteDrivingTrueReadback { source: 'osrm-route-driving'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OsrmRouteDrivingReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateOsrmRouteDrivingTrueReadback(card: OsrmRouteDrivingCatalogCard, rb: any): OsrmRouteDrivingTrueReadback {
  if (!rb || rb.source !== 'osrm-route-driving' || rb.trueReadback !== 'done') throw new Error('osrm-route-driving readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('osrm-route-driving readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 898 || rb.refetchSha256 !== '08ff7f90589b32d3404676dd0a44f419a2d9293de1578d5ca9eeec81a0641ddf' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('osrm-route-driving readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.lng !== c.lng || e.lat !== c.lat || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`osrm-route-driving readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('Berlin three-point driving route query scope') || !String(rb.note).includes('not global road network') || !String(rb.note).includes('name/lng/lat only')) throw new Error('osrm-route-driving readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('osrm-route-driving readback accepted/price');
  return rb as OsrmRouteDrivingTrueReadback;
}
