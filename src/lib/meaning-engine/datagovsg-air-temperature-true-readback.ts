// data.gov.sg 新加坡气温真读回读校验（CMD254·liudi-real-s1m35-1225）
// 复抓官方实时 API，HTTP200 2805B，stationId/stationName
// match 3/3、18 站再实查；气温为实时读数，refetchValue
// 相对 catalogValue 漂移属 live drift 非结构漂移。接口未给
// 总数字段 refetchTotalResults=null 不垫数，样本前三非全部
// 明细，不收经纬度/deviceId。
import type { DatagovsgAirTemperatureCatalogCard } from './datagovsg-air-temperature-catalog-card';
export interface DatagovsgAirTemperatureReadbackEntry { stationId: string; stationName: string; catalogValue: number; refetchValue: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DatagovsgAirTemperatureTrueReadback { source: 'datagovsg-air-temperature'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DatagovsgAirTemperatureReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDatagovsgAirTemperatureTrueReadback(card: DatagovsgAirTemperatureCatalogCard, rb: any): DatagovsgAirTemperatureTrueReadback {
  if (!rb || rb.source !== 'datagovsg-air-temperature' || rb.trueReadback !== 'done') throw new Error('datagovsg-air-temperature readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('datagovsg-air-temperature readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 2805 || rb.refetchSha256 !== 'acbc01a7367e1682c8cbdc1c121dae1b26b71583a9c4f8aaf717aee40637b725' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('datagovsg-air-temperature readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.stationId !== c.stationId || e.stationName !== c.stationName || e.catalogValue !== c.value || typeof e.refetchValue !== 'number' || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`datagovsg-air-temperature readback entry mismatch ${e.stationId}`);
  });
  if (!String(rb.note).includes('live drift') || !String(rb.note).includes('refetchTotalResults=null') || !String(rb.note).includes('18 stations')) throw new Error('datagovsg-air-temperature readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('datagovsg-air-temperature readback accepted/price');
  return rb as DatagovsgAirTemperatureTrueReadback;
}
