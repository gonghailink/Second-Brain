// MLB 球队真读回读校验（CMD254·liudi-real-s1bd-1225）
// 逐 id 官方 statsapi.mlb.com/api/v1/teams/{id} 真抓 3/3 HTTP200，
// id/name/abbreviation/locationName/league/division/firstYearOfPlay/
// active 与目录卡全字段 match 3/3。
import type { MlbTeamsCatalogCard } from './mlb-teams-catalog-card';
export interface MlbTeamsReadbackEntry { id: number; name: string; abbreviation: string; locationName: string; leagueName: string; divisionName: string; firstYearOfPlay: string; active: boolean; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface MlbTeamsTrueReadback { source: 'mlb-teams'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: MlbTeamsReadbackEntry[]; accepted: false; price: null; }
export function validateMlbTeamsTrueReadback(card: MlbTeamsCatalogCard, rb: any): MlbTeamsTrueReadback {
  if (!rb || rb.source !== 'mlb-teams' || rb.trueReadback !== 'done') throw new Error('mlb-teams readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('mlb-teams readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('mlb-teams readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.abbreviation !== c.abbreviation || e.locationName !== c.locationName || e.leagueName !== c.leagueName || e.divisionName !== c.divisionName || e.firstYearOfPlay !== c.firstYearOfPlay || e.active !== c.active || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`mlb-teams readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('mlb-teams readback accepted/price');
  return rb as MlbTeamsTrueReadback;
}
