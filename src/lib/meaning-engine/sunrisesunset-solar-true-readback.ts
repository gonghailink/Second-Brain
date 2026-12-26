// Sunrise-Sunset 真读回读校验（CMD254·liudi-real-s3h7-1225）
// 官方端点复抓 HTTP200 495B sha 与目录卡全等、
// totalResults=null（接口未给总数）不垫数未漂移；
// sunrise/solar_noon/sunset 三事件 event/time/
// dayLengthSeconds/status/tzid 与目录卡 match 3/3；
// 样本不收 twilight 明细。
import type { SunriseSunsetCatalogCard } from './sunrisesunset-solar-catalog-card';
export interface SunriseSunsetReadbackEntry { event: string; time: string; dayLengthSeconds: number; status: string; tzid: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SunriseSunsetTrueReadback { source: 'sunrisesunset-solar'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchSha256: string; trueReadback: 'done'; entries: SunriseSunsetReadbackEntry[]; accepted: false; price: null; }
export function validateSunriseSunsetTrueReadback(card: SunriseSunsetCatalogCard, rb: any): SunriseSunsetTrueReadback {
  if (!rb || rb.source !== 'sunrisesunset-solar' || rb.trueReadback !== 'done') throw new Error('sunrisesunset-solar readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('sunrisesunset-solar readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('sunrisesunset-solar readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.event !== c.event || e.time !== c.time || e.dayLengthSeconds !== c.dayLengthSeconds || e.status !== c.status || e.tzid !== c.tzid || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`sunrisesunset-solar readback entry mismatch ${e.event}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('sunrisesunset-solar readback accepted/price');
  return rb as SunriseSunsetTrueReadback;
}
