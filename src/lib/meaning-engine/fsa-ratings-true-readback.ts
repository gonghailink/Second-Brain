// FSA 食品卫生评级真读回读校验（CMD254·liudi-real-s3aw-1225）
// 逐 FHRSID 官方 api.ratings.food.gov.uk/Establishments/{id}
// (x-api-version: 2) 真抓 3/3 HTTP200，fhrsId/businessName/
// businessType/ratingValue/ratingDate/schemeType/
// localAuthorityName 与目录卡全字段 match 3/3（评级为抓取
// 时刻快照，本次复抓未漂移；漂移时须如实登记不得藏）。
import type { FsaRatingsCatalogCard } from './fsa-ratings-catalog-card';
export interface FsaRatingsReadbackEntry { fhrsId: number; businessName: string; businessType: string; ratingValue: string; ratingDate: string; schemeType: string; localAuthorityName: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface FsaRatingsTrueReadback { source: 'fsa-ratings'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: FsaRatingsReadbackEntry[]; accepted: false; price: null; }
export function validateFsaRatingsTrueReadback(card: FsaRatingsCatalogCard, rb: any): FsaRatingsTrueReadback {
  if (!rb || rb.source !== 'fsa-ratings' || rb.trueReadback !== 'done') throw new Error('fsa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('fsa readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('fsa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.fhrsId !== c.fhrsId || e.businessName !== c.businessName || e.businessType !== c.businessType || e.ratingValue !== c.ratingValue || e.ratingDate !== c.ratingDate || e.schemeType !== c.schemeType || e.localAuthorityName !== c.localAuthorityName || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`fsa readback entry mismatch ${e.fhrsId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('fsa readback accepted/price');
  return rb as FsaRatingsTrueReadback;
}
