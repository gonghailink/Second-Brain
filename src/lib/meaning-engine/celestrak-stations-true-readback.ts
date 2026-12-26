// CelesTrak 空间站轨道根数真读回读校验（CMD254·liudi-real-s3j1-1225）
// 官方端点复抓 HTTP200 7158B sha 与目录卡全等、totalResults=17
// （stations 组返回数组长度口径）未漂移；前三条 objectName/
// objectId/noradCatId/epoch/meanMotion/eccentricity/inclination
// 与目录卡 match 3/3；样本不收 RA_OF_ASC_NODE/ARG_OF_PERICENTER/
// MEAN_ANOMALY/BSTAR 完整根数明细。
import type { CelestrakStationsCatalogCard } from './celestrak-stations-catalog-card';
export interface CelestrakStationsReadbackEntry { objectName: string; objectId: string; noradCatId: number; epoch: string; meanMotion: number; eccentricity: number; inclination: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CelestrakStationsTrueReadback { source: 'celestrak-stations'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CelestrakStationsReadbackEntry[]; accepted: false; price: null; }
export function validateCelestrakStationsTrueReadback(card: CelestrakStationsCatalogCard, rb: any): CelestrakStationsTrueReadback {
  if (!rb || rb.source !== 'celestrak-stations' || rb.trueReadback !== 'done') throw new Error('celestrak-stations readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('celestrak-stations readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 17 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('celestrak-stations readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.objectName !== c.objectName || e.objectId !== c.objectId || e.noradCatId !== c.noradCatId || e.epoch !== c.epoch || e.meanMotion !== c.meanMotion || e.eccentricity !== c.eccentricity || e.inclination !== c.inclination || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`celestrak-stations readback entry mismatch ${e.noradCatId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('celestrak-stations readback accepted/price');
  return rb as CelestrakStationsTrueReadback;
}
