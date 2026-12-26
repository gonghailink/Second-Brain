// 意义引擎第一百零四门 Spaceflight News 文章检索正式目录卡（CMD254·liudi-real-s1g2-1225）
// 草案证据（hundredfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=279 为 count、
// search=climate 查询口径，样本为第一页三条，非全部文章明细；
// 样本只收 id/title/newsSite/publishedAt/featured，不收
// authors/url/image_url/summary/launches/events；许可未核、商用不假设。
import {
  verifySpaceflightArticlesCatalogDraft,
  type SpaceflightArticlesCatalogDraft,
} from './spaceflight-articles-catalog-draft';
export type SpaceflightArticlesCatalogCard = Omit<SpaceflightArticlesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateSpaceflightArticlesCatalogCard(v: unknown): SpaceflightArticlesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('spaceflight-articles card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('spaceflight-articles card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SpaceflightArticlesCatalogDraft;
  const r = verifySpaceflightArticlesCatalogDraft(draft);
  if (!r.ok) throw new Error(`spaceflight-articles card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3&search=climate') {
    throw new Error('spaceflight-articles query scope mismatch');
  }
  if (draft.totalResults !== 279) {
    throw new Error('spaceflight-articles totalResults must be 279 (count, search=climate scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.title || !e.newsSite
      || Number.isNaN(Date.parse(e.publishedAt)) || typeof e.featured !== 'boolean'
      || 'authors' in e || 'url' in e || 'image_url' in e
      || 'summary' in e || 'launches' in e || 'events' in e) {
      throw new Error('spaceflight-articles entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('spaceflight-articles fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SpaceflightArticlesCatalogDraft };
