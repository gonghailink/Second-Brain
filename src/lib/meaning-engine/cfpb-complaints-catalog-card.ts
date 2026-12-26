// 意义引擎第六十一门 CFPB 消费者投诉正式目录卡（CMD254·liudi-real-s2br-1225）
// 草案证据（sixtyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=802030 为
// hits.total.value search_term=credit card 查询口径，样本为第一页三条，
// 非全部 CFPB 投诉明细；样本只收 complaintId/product/issue/company/
// dateReceived/state/submittedVia/timely/companyResponse，不收 zip_code
// 与叙事文本；许可未核，商用不假设。
import {
  verifyCfpbComplaintsCatalogDraft,
  type CfpbComplaintsCatalogDraft,
} from './cfpb-complaints-catalog-draft';
export type CfpbComplaintsCatalogCard = Omit<CfpbComplaintsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CFPB_COMPLAINTS_TOTAL = 802030;
export function validateCfpbComplaintsCatalogCard(v: unknown): CfpbComplaintsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('cfpb-complaints card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('cfpb-complaints card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CfpbComplaintsCatalogDraft;
  const r = verifyCfpbComplaintsCatalogDraft(draft);
  if (!r.ok) throw new Error(`cfpb-complaints card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search_term=credit card size=3 no_aggs=true') {
    throw new Error('cfpb-complaints query scope mismatch');
  }
  if (draft.totalResults !== CFPB_COMPLAINTS_TOTAL) {
    throw new Error('cfpb-complaints totalResults must be 802030');
  }
  for (const e of draft.entries) {
    if (!/^[0-9]+$/.test(e.complaintId)
      || !e.product
      || !e.issue
      || !e.company
      || Number.isNaN(Date.parse(e.dateReceived))
      || !/^[A-Z]{2}$/.test(e.state)
      || !e.submittedVia
      || (e.timely !== 'Yes' && e.timely !== 'No')
      || !e.companyResponse
      || 'zip_code' in e
      || 'zipCode' in e
      || 'narrative' in e) {
      throw new Error('cfpb-complaints entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('cfpb-complaints fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CfpbComplaintsCatalogDraft };
