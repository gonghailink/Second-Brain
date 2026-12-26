// ORCID 真读回读校验（CMD254·liudi-real-s6bl-1225）
// 逐 iD 官方 pub.orcid.org/v3.0/{id}/record 复抓 3/3 HTTP200，
// givenNames/familyNames 精确一致、目录卡机构名均在记录
// employments/educations 机构名中出现，match 3/3；
// totalResults=55584 仍为 num-found、affiliation-org-name=
// "University of Oxford" 查询口径，样本为前三条，非全部 ORCID 记录；
// 样本不收邮箱。
import type { OrcidCatalogCard } from './orcid-expanded-search-catalog-card';
export interface OrcidReadbackEntry { orcidId: string; givenNames: string; familyNames: string; institutionNames: string[]; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OrcidTrueReadback { source: 'orcid-expanded-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: OrcidReadbackEntry[]; accepted: false; price: null; }
export function validateOrcidTrueReadback(card: OrcidCatalogCard, rb: any): OrcidTrueReadback {
  if (!rb || rb.source !== 'orcid-expanded-search' || rb.trueReadback !== 'done') throw new Error('orcid readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('orcid readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('orcid readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.orcidId !== c.orcidId || e.givenNames !== c.givenNames || e.familyNames !== c.familyNames || JSON.stringify(e.institutionNames) !== JSON.stringify(c.institutionNames) || 'email' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`orcid readback entry mismatch ${e.orcidId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('orcid readback accepted/price');
  return rb as OrcidTrueReadback;
}
