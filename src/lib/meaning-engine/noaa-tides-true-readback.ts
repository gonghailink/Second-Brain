// NOAA 真读回读校验（CMD254·liudi-real-s1ab-1225）
// 逐 stationId 官方 stations/{id}.json 真抓，目录卡全字段 match 3/3，
// affiliations（NWLON/NWLON/PORTS）真在站点记录内。
import type { NoaaTidesCatalogCard } from './noaa-tides-catalog-card';
import type { NoaaTidesEntry } from './noaa-tides-catalog-draft';
export interface NoaaReadbackEntry extends NoaaTidesEntry { affiliations: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NoaaTrueReadback { source: 'noaa-tides'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: NoaaReadbackEntry[]; accepted: false; price: null; }
export function validateNoaaTrueReadback(card: NoaaTidesCatalogCard, rb: any): NoaaTrueReadback {
  if (!rb || rb.source !== 'noaa-tides' || rb.trueReadback !== 'done') throw new Error('noaa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('noaa readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('noaa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.stationId !== c.stationId || e.name !== c.name || e.state !== c.state || e.lat !== c.lat || e.lng !== c.lng || e.tidal !== c.tidal || !e.affiliations || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`noaa readback entry mismatch ${e.stationId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('noaa readback accepted/price');
  return rb as NoaaTrueReadback;
}
