// 意义引擎第八十九门 Hacker News 官方检索正式目录卡（CMD254·liudi-real-s2d1-1225）
// 草案证据（eightyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=132314 为
// nbHits query=climate 查询口径，样本为第一页三条，非全部 HN 帖子明细；
// 样本只收 objectID/title/points/numComments/createdAt，不收作者/url/正文；
// 许可未核，商用不假设。
import {
  verifyHnAlgoliaSearchCatalogDraft,
  type HnAlgoliaSearchCatalogDraft,
} from './hn-algolia-search-catalog-draft';
export type HnCatalogCard = Omit<HnAlgoliaSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const HN_TOTAL = 132314;
const OBJECT_ID_RE = /^[0-9]+$/;
export function validateHnCatalogCard(v: unknown): HnCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hn card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hn card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HnAlgoliaSearchCatalogDraft;
  const r = verifyHnAlgoliaSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`hn card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'query=climate&hitsPerPage=3') {
    throw new Error('hn query scope mismatch');
  }
  if (draft.totalResults !== HN_TOTAL) {
    throw new Error('hn totalResults must be 132314');
  }
  for (const e of draft.entries) {
    if (!OBJECT_ID_RE.test(e.objectID)
      || !e.title
      || !Number.isInteger(e.points) || e.points < 0
      || !Number.isInteger(e.numComments) || e.numComments < 0
      || Number.isNaN(Date.parse(e.createdAt))
      || 'author' in e || 'url' in e || 'story_text' in e) {
      throw new Error('hn entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hn fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HnAlgoliaSearchCatalogDraft };
