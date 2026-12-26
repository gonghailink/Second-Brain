// CFPB 真读回读校验（CMD254·liudi-real-s2bs-1225）
// 逐投诉官方 search/api/v1/{id} 真抓 3/3 HTTP200，全字段与目录卡
// match 3/3；清单复抓 totalResults=802030 未漂移（search_term=credit
// card 查询口径，样本第一页三条非全部投诉明细）；不收 zip/叙事。
import type { CfpbComplaintsCatalogCard } from './cfpb-complaints-catalog-card';
export interface CfpbReadbackEntry { complaintId: string; product: string; issue: string; company: string; dateReceived: string; state: string; submittedVia: string; timely: string; companyResponse: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CfpbTrueReadback { source: 'cfpb-complaints'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CfpbReadbackEntry[]; accepted: false; price: null; }
export function validateCfpbTrueReadback(card: CfpbComplaintsCatalogCard, rb: any): CfpbTrueReadback {
  if (!rb || rb.source !== 'cfpb-complaints' || rb.trueReadback !== 'done') throw new Error('cfpb readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 === card.sha256) throw new Error('cfpb readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 802030 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cfpb readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.complaintId !== c.complaintId || e.product !== c.product || e.issue !== c.issue || e.company !== c.company || e.dateReceived !== c.dateReceived || e.state !== c.state || e.submittedVia !== c.submittedVia || e.timely !== c.timely || e.companyResponse !== c.companyResponse || 'zip_code' in e || 'narrative' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`cfpb readback entry mismatch ${e.complaintId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cfpb readback accepted/price');
  return rb as CfpbTrueReadback;
}
