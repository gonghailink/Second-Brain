// NLM Clinical Tables RxTerms 药名搜索真读回读校验
// （CMD254·liudi-real-s3k26-1225）
// 复抓官方 API rxterms/v3/search?terms=aspirin&maxList=3，
// HTTP200 169B，sha 与目录卡全等无漂移；name match 3/3。
// totalResults=15 明标 terms=aspirin 查询口径、非 RxTerms
// 全集，样本前三非全部明细，不收代码/剂型明细/处方信息。
import type { ClinicalTablesRxTermsCatalogCard } from './clinicaltables-rxterms-catalog-card';
export interface ClinicalTablesRxTermsReadbackEntry { name: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ClinicalTablesRxTermsTrueReadback { source: 'clinicaltables-rxterms'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ClinicalTablesRxTermsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateClinicalTablesRxTermsTrueReadback(card: ClinicalTablesRxTermsCatalogCard, rb: any): ClinicalTablesRxTermsTrueReadback {
  if (!rb || rb.source !== 'clinicaltables-rxterms' || rb.trueReadback !== 'done') throw new Error('clinicaltables-rxterms readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('clinicaltables-rxterms readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 15 || rb.refetchBytes !== 169 || rb.refetchSha256 !== 'b52e4fdff87ee6996130ae2f2fc45afe2d42750eef134caab76e99cebcdc35e5' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('clinicaltables-rxterms readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || Object.keys(e).length !== 5 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`clinicaltables-rxterms readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('totalResults=15') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not RxTerms whole set')) throw new Error('clinicaltables-rxterms readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('clinicaltables-rxterms readback accepted/price');
  return rb as ClinicalTablesRxTermsTrueReadback;
}
