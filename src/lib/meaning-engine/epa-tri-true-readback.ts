// EPA 真读回读校验（CMD254·liudi-real-s6af-1225）
// 逐 triFacilityId 官方 efservice/TRI_FACILITY/TRI_FACILITY_ID/{id}/JSON
// 真抓，目录卡全字段 match 3/3；街道/电话/邮箱不入回读条目。
import type { EpaTriCatalogCard } from './epa-tri-catalog-card';
import type { EpaTriEntry } from './epa-tri-catalog-draft';
export interface EpaReadbackEntry extends EpaTriEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface EpaTrueReadback { source: 'epa-tri'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: EpaReadbackEntry[]; accepted: false; price: null; }
export function validateEpaTrueReadback(card: EpaTriCatalogCard, rb: any): EpaTrueReadback {
  if (!rb || rb.source !== 'epa-tri' || rb.trueReadback !== 'done') throw new Error('epa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('epa readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('epa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.triFacilityId !== c.triFacilityId || e.facilityName !== c.facilityName || e.cityName !== c.cityName || e.countyName !== c.countyName || e.stateAbbr !== c.stateAbbr || e.region !== c.region || e.facClosedInd !== c.facClosedInd || e.epaRegistryId !== c.epaRegistryId || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`epa readback entry mismatch ${e.triFacilityId}`);
    const s = JSON.stringify(e).toLowerCase();
    if (s.includes('street') || s.includes('phone') || s.includes('email') || s.includes('@')) throw new Error('epa readback pii leak');
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('epa readback accepted/price');
  return rb as EpaTrueReadback;
}
