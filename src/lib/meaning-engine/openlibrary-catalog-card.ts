// 意义引擎第四十一门 Open Library 作品目录正式目录卡（CMD254·liudi-real-s2at-1225）
// 草案证据（fortyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1135 为
// q=the lord of the rings 查询口径，非全部 Open Library 作品；许可未核，商用不假设。
import {
  verifyOpenLibraryCatalogDraft,
  type OpenLibraryCatalogDraft,
} from './openlibrary-catalog-draft';
export type OpenLibraryCatalogCard = Omit<OpenLibraryCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenLibraryCatalogCard(v: unknown): OpenLibraryCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openlibrary card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openlibrary card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenLibraryCatalogDraft;
  const r = verifyOpenLibraryCatalogDraft(draft);
  if (!r.ok) throw new Error(`openlibrary card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search q=the lord of the rings limit=3 fields=key,title,author_name,first_publish_year,edition_count') {
    throw new Error('openlibrary query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!/^\/works\/OL\d+W$/.test(e.key) || !e.title
      || !Array.isArray(e.authorName) || e.authorName.length === 0
      || !Number.isInteger(e.firstPublishYear) || e.firstPublishYear <= 0
      || !Number.isInteger(e.editionCount) || e.editionCount <= 0) {
      throw new Error('openlibrary entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openlibrary fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenLibraryCatalogDraft };
