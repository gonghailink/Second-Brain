// iNaturalist 真读回读校验（CMD254·liudi-real-s2bc-1225）
// 逐 id 官方 api.inaturalist.org/v1/observations/{id} 复抓 3/3 HTTP200，
// id/speciesGuess/taxonId/taxonName/observedOn/qualityGrade/placeGuess/uri
// 与目录卡全字段 match 3/3；三条 license_code 均为 null（无再用许可）；
// totalResults=27583 仍为 taxon_name=Panthera leo 查询口径，非全部观测。
import type { INaturalistCatalogCard } from './inaturalist-observations-catalog-card';
export interface INaturalistReadbackEntry { id: number; speciesGuess: string; taxonId: number; taxonName: string; observedOn: string; qualityGrade: string; placeGuess: string | null; uri: string; licenseCode: null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface INaturalistTrueReadback { source: 'inaturalist-observations'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: INaturalistReadbackEntry[]; accepted: false; price: null; }
export function validateINaturalistTrueReadback(card: INaturalistCatalogCard, rb: any): INaturalistTrueReadback {
  if (!rb || rb.source !== 'inaturalist-observations' || rb.trueReadback !== 'done') throw new Error('inaturalist readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('inaturalist readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('inaturalist readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.speciesGuess !== c.speciesGuess || e.taxonId !== c.taxonId || e.taxonName !== c.taxonName || e.observedOn !== c.observedOn || e.qualityGrade !== c.qualityGrade || e.placeGuess !== c.placeGuess || e.uri !== c.uri || e.licenseCode !== null || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`inaturalist readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('inaturalist readback accepted/price');
  return rb as INaturalistTrueReadback;
}
