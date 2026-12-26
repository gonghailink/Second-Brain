// ECCC 加拿大气候站 真读回读校验（CMD254·liudi-real-s1m83-1225）
// 复抓 api.weather.gc.ca collections/climate-stations/items?limit=3&f=json
// HTTP200 3859B 同字节，sha 与目录卡差仅 volatile timeStamp 字段，
// stationId/stationName/provinceCode/climateIdentifier match 3/3。
// refetchTotalResults=8424 为 numberMatched 气候站总数口径，
// limit=3 查询量样本前三非全部明细，不收 lat/lon/elevation 明细。
import type { EcccClimateStationsCatalogCard } from './eccc-climate-stations-catalog-card';
export interface EcccClimateStationsReadbackEntry { stationId: number; httpStatus: number; match: boolean; }
export interface EcccClimateStationsTrueReadback { source: 'eccc-climate-stations'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EcccClimateStationsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEcccClimateStationsTrueReadback(card: EcccClimateStationsCatalogCard, rb: any): EcccClimateStationsTrueReadback {
  if (!rb || rb.source !== 'eccc-climate-stations' || rb.trueReadback !== 'done') throw new Error('eccc-climate-stations readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('eccc-climate-stations readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 8424 || rb.refetchBytes !== 3859 || rb.refetchSha256 !== 'ecc06ae6b05638073a31c81cb06af5030206885288b7479a030f5d96e84f7679' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('eccc-climate-stations readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.stationId !== c.stationId || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`eccc-climate-stations readback entry mismatch ${e.stationId}`);
  });
  if (!String(rb.note).includes('volatile timeStamp') || !String(rb.note).includes('numberMatched') || !String(rb.note).includes('lat/lon/elevation/operator/date-range detail excluded')) throw new Error('eccc-climate-stations readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('eccc-climate-stations readback accepted/price');
  return rb as EcccClimateStationsTrueReadback;
}
