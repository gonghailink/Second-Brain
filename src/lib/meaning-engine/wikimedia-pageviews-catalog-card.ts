// 意义引擎第四十四门 Wikimedia Pageviews 正式目录卡（CMD254·liudi-real-s3az-1225）
// 草案证据（fortyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1000 为
// en.wikipedia all-access 2026-12-23 单日 top 清单口径，非全部维基页面/全部阅读量；
// 许可未核，商用不假设。
import {
  verifyWikimediaPageviewsCatalogDraft,
  type WikimediaPageviewsCatalogDraft,
} from './wikimedia-pageviews-catalog-draft';
export type WikimediaPageviewsCatalogCard = Omit<WikimediaPageviewsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateWikimediaPageviewsCatalogCard(v: unknown): WikimediaPageviewsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('wikimedia-pageviews card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('wikimedia-pageviews card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WikimediaPageviewsCatalogDraft;
  const r = verifyWikimediaPageviewsCatalogDraft(draft);
  if (!r.ok) throw new Error(`wikimedia-pageviews card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'pageviews/top en.wikipedia all-access 2026/12/23') {
    throw new Error('wikimedia-pageviews query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.article || !Number.isInteger(e.views) || e.views <= 0
      || !Number.isInteger(e.rank) || e.rank <= 0) {
      throw new Error('wikimedia-pageviews entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('wikimedia-pageviews fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WikimediaPageviewsCatalogDraft };
