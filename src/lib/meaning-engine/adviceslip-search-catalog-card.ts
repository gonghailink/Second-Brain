// 意义引擎第一百一十二门 AdviceSlip 建议检索正式目录卡（CMD254·liudi-real-s6h5-1225）
// 草案证据（hundredtwelfth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=11 为 total_results、
// query=life 查询口径，样本为返回清单前三条，非全部建议明细；
// 样本只收 id/advice/date；许可未核、商用不假设。
import {
  verifyAdviceSlipSearchCatalogDraft,
  type AdviceSlipSearchCatalogDraft,
} from './adviceslip-search-catalog-draft';
export type AdviceSlipSearchCatalogCard = Omit<AdviceSlipSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateAdviceSlipSearchCatalogCard(v: unknown): AdviceSlipSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('adviceslip-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('adviceslip-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as AdviceSlipSearchCatalogDraft;
  const r = verifyAdviceSlipSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`adviceslip-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'life') {
    throw new Error('adviceslip-search query scope mismatch');
  }
  if (draft.totalResults !== 11) {
    throw new Error('adviceslip-search totalResults must be 11 (total_results, query=life scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.advice || !e.date) {
      throw new Error('adviceslip-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('adviceslip-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { AdviceSlipSearchCatalogDraft };
