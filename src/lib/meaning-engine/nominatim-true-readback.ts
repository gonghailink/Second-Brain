// Nominatim 真读回读校验（CMD254·liudi-real-s1ar-1225）
// 逐 osmId 官方 lookup?osm_ids=R{id} 真抓 3/3 HTTP200，稳定字段
// osmType/osmId/name/displayName/category/type/lat/lon match 3/3。
// place_id 在 Nominatim 非稳定标识：2/3 已漂移，readbackPlaceId
// 如实登记 placeIdDrift，不藏不垫。
import type { NominatimCatalogCard } from './nominatim-catalog-card';
import type { NominatimEntry } from './nominatim-catalog-draft';
export interface NominatimReadbackEntry extends NominatimEntry { readbackPlaceId: number; placeIdDrift: boolean; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NominatimTrueReadback { source: 'nominatim'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: NominatimReadbackEntry[]; accepted: false; price: null; }
export function validateNominatimTrueReadback(card: NominatimCatalogCard, rb: any): NominatimTrueReadback {
  if (!rb || rb.source !== 'nominatim' || rb.trueReadback !== 'done') throw new Error('nominatim readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nominatim readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nominatim readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.osmType !== c.osmType || e.osmId !== c.osmId || e.name !== c.name || e.displayName !== c.displayName || e.category !== c.category || e.type !== c.type || e.lat !== c.lat || e.lon !== c.lon || e.placeId !== c.placeId || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`nominatim readback entry mismatch ${e.osmId}`);
    if (!Number.isInteger(e.readbackPlaceId) || e.readbackPlaceId <= 0 || e.placeIdDrift !== (e.readbackPlaceId !== c.placeId)) throw new Error(`nominatim readback placeId drift mismatch ${e.osmId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nominatim readback accepted/price');
  return rb as NominatimTrueReadback;
}
