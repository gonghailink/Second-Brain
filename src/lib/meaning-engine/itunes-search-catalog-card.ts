// 意义引擎第二十九门 Apple iTunes Search 正式目录卡（CMD254·liudi-real-s6am-1225）
// 草案证据（twentyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。resultCount=3 受 limit=3 截断，
// totalResults=null 不垫数；许可未核，商用不假设。
import {
  verifyItunesSearchCatalogDraft,
  type ItunesSearchCatalogDraft,
} from './itunes-search-catalog-draft';
export type ItunesSearchCatalogCard = Omit<ItunesSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateItunesSearchCatalogCard(v: unknown): ItunesSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('itunes-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('itunes-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ItunesSearchCatalogDraft;
  const r = verifyItunesSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`itunes-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'term=Beatles media=music entity=song limit=3') {
    throw new Error('itunes-search query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.trackId || !e.trackName || !e.artistName || !e.collectionName) {
      throw new Error('itunes-search entry identity incomplete');
    }
    if (e.kind !== 'song' || e.artistName !== 'The Beatles') {
      throw new Error('itunes-search entry scope mismatch');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('itunes-search totalResults must stay null (limit-truncated)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('itunes-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ItunesSearchCatalogDraft };
