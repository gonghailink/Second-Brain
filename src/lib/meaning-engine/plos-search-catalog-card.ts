// 意义引擎第八十六门 PLOS 官方检索正式目录卡（CMD254·liudi-real-s2c7-1225）
// 草案证据（eightysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=2672 为
// response.numFound title:climate 查询口径，样本为第一页三条，非全部
// PLOS 文章明细；样本只收 doi/title/journal/publicationDate/articleType，
// 不收作者与摘要；许可未核，商用不假设。
import {
  verifyPlosSearchCatalogDraft,
  type PlosSearchCatalogDraft,
} from './plos-search-catalog-draft';
export type PlosCatalogCard = Omit<PlosSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const PLOS_TOTAL = 2672;
const DOI_RE = /^10\.1371\/[A-Za-z0-9.]+$/;
export function validatePlosCatalogCard(v: unknown): PlosCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('plos card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('plos card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PlosSearchCatalogDraft;
  const r = verifyPlosSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`plos card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=title:climate&rows=3&fl=id,title_display,journal,publication_date,article_type') {
    throw new Error('plos query scope mismatch');
  }
  if (draft.totalResults !== PLOS_TOTAL) {
    throw new Error('plos totalResults must be 2672');
  }
  for (const e of draft.entries) {
    if (!DOI_RE.test(e.doi)
      || !e.title || !e.journal || !e.articleType
      || Number.isNaN(Date.parse(e.publicationDate))
      || 'authors' in e || 'abstract' in e) {
      throw new Error('plos entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('plos fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PlosSearchCatalogDraft };
