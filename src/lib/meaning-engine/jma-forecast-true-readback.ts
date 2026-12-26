// JMA 日本气象厅东京预报真读回读校验（CMD254·liudi-real-s2m30-1225）
// 复抓官方 JSON forecast/130000.json，HTTP200 7054B，
// sha 与目录卡全等无漂移；areaName/areaCode/weatherCodes match 3/3。
// totalResults=null 接口未给总数不垫数、非 JMA 预报全集，本次实查
// 2 份报告、首份首时序 4 区，样本前三非全部明细，
// 不收 weathers/winds/waves/pops/temps。
import type { JmaForecastCatalogCard } from './jma-forecast-catalog-card';
export interface JmaForecastReadbackEntry { areaName: string; areaCode: string; weatherCodes: string[]; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface JmaForecastTrueReadback { source: 'jma-forecast'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: JmaForecastReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateJmaForecastTrueReadback(card: JmaForecastCatalogCard, rb: any): JmaForecastTrueReadback {
  if (!rb || rb.source !== 'jma-forecast' || rb.trueReadback !== 'done') throw new Error('jma-forecast readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('jma-forecast readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 7054 || rb.refetchSha256 !== 'fe4a03bf05d9d803d2cec191631951353ba73d8d753ad70804eedc6ac97a022a' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('jma-forecast readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.areaName !== c.areaName || e.areaCode !== c.areaCode || JSON.stringify(e.weatherCodes) !== JSON.stringify(c.weatherCodes) || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`jma-forecast readback entry mismatch ${e.areaCode}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not JMA forecast whole set')) throw new Error('jma-forecast readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('jma-forecast readback accepted/price');
  return rb as JmaForecastTrueReadback;
}
