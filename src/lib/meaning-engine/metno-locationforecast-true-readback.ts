// MET Norway Locationforecast 真读回读校验（CMD254·liudi-real-s2ay-1225）
// 同官方 endpoint 复抓 HTTP200 35865B sha 与目录卡字节级相同，
// timeseries 84、updated_at 2026-12-24T19:28:30Z，样本 3/3 match；
// 预报快照非实测，totalResults=84 仍为 Oslo 单点查询口径。
import type { MetnoLocationforecastCatalogCard } from './metno-locationforecast-catalog-card';
export interface MetnoLocationforecastReadbackEntry { time: string; airTemperature: number; relativeHumidity: number; windSpeed: number; symbolCode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MetnoLocationforecastTrueReadback { source: 'metno-locationforecast'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; updatedAt: string; trueReadback: 'done'; entries: MetnoLocationforecastReadbackEntry[]; accepted: false; price: null; }
export function validateMetnoLocationforecastTrueReadback(card: MetnoLocationforecastCatalogCard, rb: any): MetnoLocationforecastTrueReadback {
  if (!rb || rb.source !== 'metno-locationforecast' || rb.trueReadback !== 'done') throw new Error('metno readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('metno readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 84 || rb.updatedAt !== '2026-12-24T19:28:30Z' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('metno readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.time !== c.time || e.airTemperature !== c.airTemperature || e.relativeHumidity !== c.relativeHumidity || e.windSpeed !== c.windSpeed || e.symbolCode !== c.symbolCode || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`metno readback entry mismatch ${e.time}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('metno readback accepted/price');
  return rb as MetnoLocationforecastTrueReadback;
}
