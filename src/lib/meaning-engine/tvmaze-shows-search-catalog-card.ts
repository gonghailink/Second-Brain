// 意义引擎第九十五门 TVmaze 电视节目检索正式目录卡（CMD254·liudi-real-s6f3-1225）
// 草案证据（ninetyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=10 为
// q=climate 检索返回数组长度口径（接口未给 total 字段，不冒充全部匹配
// 总数），样本为清单前三条，非全部 TVmaze 节目明细；样本只收
// id/name/type/language/status/premiered，不收 summary/image/url/network；
// 许可未核、商用不假设。
import {
  verifyTvmazeShowsSearchCatalogDraft,
  type TvmazeShowsSearchCatalogDraft,
} from './tvmaze-shows-search-catalog-draft';
export type TvmazeShowsCatalogCard = Omit<TvmazeShowsSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function validateTvmazeShowsCatalogCard(v: unknown): TvmazeShowsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('tvmaze-shows-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('tvmaze-shows-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as TvmazeShowsSearchCatalogDraft;
  const r = verifyTvmazeShowsSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`tvmaze-shows-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate') {
    throw new Error('tvmaze-shows-search query scope mismatch');
  }
  if (draft.totalResults !== 10) {
    throw new Error('tvmaze-shows-search totalResults must be 10 (q=climate returned array length, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name || !e.type || !e.language
      || !e.status || !DATE_RE.test(e.premiered)
      || 'summary' in e || 'image' in e || 'url' in e || 'network' in e) {
      throw new Error('tvmaze-shows-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('tvmaze-shows-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { TvmazeShowsSearchCatalogDraft };
