// 意义引擎第九十门 Gutendex 书目检索正式目录卡（CMD254·liudi-real-s1e4-1225）
// 草案证据（ninetieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=24 为
// count search=climate 查询口径，样本为第一页三条，非全部 Project
// Gutenberg 书目明细；样本只收 id/title/downloadCount/languages/
// copyright/mediaType，不收作者/主题/格式链接；许可未核，商用不假设。
import {
  verifyGutendexBooksCatalogDraft,
  type GutendexBooksCatalogDraft,
} from './gutendex-books-catalog-draft';
export type GutendexCatalogCard = Omit<GutendexBooksCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const GUTENDEX_TOTAL = 24;
export function validateGutendexCatalogCard(v: unknown): GutendexCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('gutendex card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('gutendex card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GutendexBooksCatalogDraft;
  const r = verifyGutendexBooksCatalogDraft(draft);
  if (!r.ok) throw new Error(`gutendex card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search=climate') {
    throw new Error('gutendex query scope mismatch');
  }
  if (draft.totalResults !== GUTENDEX_TOTAL) {
    throw new Error('gutendex totalResults must be 24');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0
      || !e.title || !e.mediaType
      || !Number.isInteger(e.downloadCount) || e.downloadCount < 0
      || !Array.isArray(e.languages) || e.languages.length === 0
      || typeof e.copyright !== 'boolean'
      || 'authors' in e || 'subjects' in e || 'formats' in e) {
      throw new Error('gutendex entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('gutendex fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GutendexBooksCatalogDraft };
