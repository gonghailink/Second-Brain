// 意义引擎第五十五门 DOAJ 开放获取文章正式目录卡（CMD254·liudi-real-s2bj-1225）
// 草案证据（fiftyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=60686 为
// total、title:climate 查询口径，样本为第一页三条，非全部 DOAJ 文章明细；
// 样本只收 id/title/year/journalTitle/doi，不收作者与摘要；许可未核，商用不假设。
import {
  verifyDoajArticlesCatalogDraft,
  type DoajArticlesCatalogDraft,
} from './doaj-articles-catalog-draft';
export type DoajArticlesCatalogCard = Omit<DoajArticlesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DOAJ_ARTICLES_TOTAL = 60686;
export function validateDoajArticlesCatalogCard(v: unknown): DoajArticlesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('doaj-articles card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('doaj-articles card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DoajArticlesCatalogDraft;
  const r = verifyDoajArticlesCatalogDraft(draft);
  if (!r.ok) throw new Error(`doaj-articles card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search/articles title:climate page=1 pageSize=3') {
    throw new Error('doaj-articles query scope mismatch');
  }
  if (draft.totalResults !== DOAJ_ARTICLES_TOTAL) {
    throw new Error('doaj-articles totalResults must be 60686');
  }
  for (const e of draft.entries) {
    if (!/^[0-9a-f]{32}$/.test(e.id) || !e.title
      || !Number.isInteger(e.year) || e.year <= 0 || !e.journalTitle
      || (e.doi !== null && !e.doi.startsWith('10.'))
      || 'author' in e || 'abstract' in e) {
      throw new Error('doaj-articles entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('doaj-articles fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DoajArticlesCatalogDraft };
