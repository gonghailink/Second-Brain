// Open-Meteo 地理编码真读回读校验（CMD254·liudi-real-s2h8-1225）
// 清单复抓 HTTP200 1175B，sha 与目录卡不同仅因 generationtime_ms
// 轮换（如实记录 refetchSha256，不冒充全等）；接口未给总数
// refetchTotalResults=null 不垫数。逐条经官方 /v1/get?id= 真抓
// 3/3 HTTP200，id/name/country/featureCode/timezone/population
// 与目录卡 match 3/3；样本不收精确坐标/postcodes/admin 层级。
import type { OpenMeteoGeocodingCatalogCard } from './openmeteo-geocoding-catalog-card';
export interface OpenMeteoGeocodingReadbackEntry { id: number; name: string; country: string; featureCode: string; timezone: string; population: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpenMeteoGeocodingTrueReadback { source: 'openmeteo-geocoding'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OpenMeteoGeocodingReadbackEntry[]; accepted: false; price: null; }
export function validateOpenMeteoGeocodingTrueReadback(card: OpenMeteoGeocodingCatalogCard, rb: any): OpenMeteoGeocodingTrueReadback {
  if (!rb || rb.source !== 'openmeteo-geocoding' || rb.trueReadback !== 'done') throw new Error('openmeteo-geocoding readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('openmeteo-geocoding readback catalog sha mismatch');
  if (rb.refetchBytes !== 1175 || rb.refetchSha256 !== '6e9396f96ab6ff3430e0f206c4d4864eb01ba68945b6ba5c58d4726eb50068ee') throw new Error('openmeteo-geocoding refetch evidence');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openmeteo-geocoding readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.country !== c.country || e.featureCode !== c.featureCode || e.timezone !== c.timezone || e.population !== c.population || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`openmeteo-geocoding readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('openmeteo-geocoding readback accepted/price');
  return rb as OpenMeteoGeocodingTrueReadback;
}
