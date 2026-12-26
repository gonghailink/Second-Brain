// Eurostat 真读回读校验（CMD254·liudi-real-s6s-1225）
// 组合端点复抓与目录卡 sha 逐字相同；逐国 DE/IT http200 对版，
// FR 单国查询源站 http500 两次如实登记，FR 值经组合复抓核。
import type { EurostatCatalogCard } from './eurostat-catalog-card';
export interface EurostatReadbackEntry { geo: string; geoLabel: string; population: number; status: string | null; time: string; via: string; httpStatus: number; bytes: number; sha256: string; match: boolean; perGeoHttpStatus?: number; }
export interface EurostatTrueReadback { source: 'eurostat-demo-pjan'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: EurostatReadbackEntry[]; combinedRefetch: { httpStatus: number; bytes: number; sha256: string; identicalToCatalog: boolean }; accepted: false; price: null; }
export function validateEurostatTrueReadback(card: EurostatCatalogCard, rb: any): EurostatTrueReadback {
  if (!rb || rb.source !== 'eurostat-demo-pjan' || rb.trueReadback !== 'done') throw new Error('eurostat readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('eurostat readback catalog sha mismatch');
  if (rb.combinedRefetch?.sha256 !== card.sha256 || rb.combinedRefetch?.identicalToCatalog !== true || rb.combinedRefetch?.httpStatus !== 200) throw new Error('eurostat combined refetch not identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('eurostat readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.geo !== c.geo || e.geoLabel !== c.geoLabel || e.population !== c.population || e.status !== c.status || e.time !== c.time || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`eurostat readback entry mismatch ${e.geo}`);
    if (e.geo === 'FR' && (e.via !== 'combined-refetch' || e.perGeoHttpStatus !== 500)) throw new Error('eurostat FR per-geo 500 must stay recorded');
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('eurostat readback accepted/price');
  return rb as EurostatTrueReadback;
}
