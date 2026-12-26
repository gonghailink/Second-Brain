// 意义引擎第八十一门 HAL 法国开放研究档案检索正式目录卡（CMD254·liudi-real-s3c1-1225）
// 草案证据（eightyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=82608 为
// response.numFound q=climate 查询口径（numFoundExact=true），样本为
// 第一页三条，非全部 HAL 文献明细；样本只收 docId/title/docType/
// producedYear，不收作者与摘要；许可未核，商用不假设。
import {
  verifyHalSearchCatalogDraft,
  type HalSearchCatalogDraft,
} from './hal-search-catalog-draft';
export type HalCatalogCard = Omit<HalSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const HAL_TOTAL = 82608;
const DOCID_RE = /^[0-9]+$/;
export function validateHalCatalogCard(v: unknown): HalCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hal card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hal card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HalSearchCatalogDraft;
  const r = verifyHalSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`hal card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate&rows=3&fl=docid,title_s,producedDateY_i,docType_s&wt=json') {
    throw new Error('hal query scope mismatch');
  }
  if (draft.totalResults !== HAL_TOTAL) {
    throw new Error('hal totalResults must be 82608');
  }
  for (const e of draft.entries) {
    if (!DOCID_RE.test(e.docId)
      || !e.title || !e.docType
      || !Number.isInteger(e.producedYear)
      || 'authors' in e || 'abstract' in e) {
      throw new Error('hal entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hal fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HalSearchCatalogDraft };
