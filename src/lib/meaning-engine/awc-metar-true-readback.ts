// AWC METAR 真读回读校验（CMD254·liudi-real-s6bd-1225）
// 逐站官方 aviationweather.gov/api/data/metar?ids={icaoId}
// &format=json 真抓 3/3 HTTP200（574/510/578B），icaoId/name/
// reportTime/temp/dewp/wspd/fltCat/metarType 与目录卡 match 3/3；
// 合抓 ids=KJFK,KLAX,KORD 复抓字节级相同 1660B sha=catalog。
// 观测为抓取时刻快照，totalResults=null 非全部 METAR 站点。
import type { AwcMetarCatalogCard } from './awc-metar-catalog-card';
export interface AwcMetarReadbackEntry { icaoId: string; name: string; reportTime: string; temp: number; dewp: number; wspd: number; fltCat: string; metarType: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface AwcMetarTrueReadback { source: 'awc-metar'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: AwcMetarReadbackEntry[]; accepted: false; price: null; }
export function validateAwcMetarTrueReadback(card: AwcMetarCatalogCard, rb: any): AwcMetarTrueReadback {
  if (!rb || rb.source !== 'awc-metar' || rb.trueReadback !== 'done') throw new Error('awc-metar readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('awc-metar readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('awc-metar readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.icaoId !== c.icaoId || e.name !== c.name || e.reportTime !== c.reportTime || e.temp !== c.temp || e.dewp !== c.dewp || e.wspd !== c.wspd || e.fltCat !== c.fltCat || e.metarType !== c.metarType || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`awc-metar readback entry mismatch ${e.icaoId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('awc-metar readback accepted/price');
  return rb as AwcMetarTrueReadback;
}
