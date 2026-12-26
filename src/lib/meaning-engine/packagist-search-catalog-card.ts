// 意义引擎第八十五门 Packagist 包搜索正式目录卡（CMD254·liudi-real-s6e0-1225）
// 草案证据（eightyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=42 为
// total q=climate 查询口径，样本为第一页三条，非全部包明细；
// 样本只收 name/downloads/favers，不收 description/repository/url；
// 许可未核，商用不假设。
import {
  verifyPackagistSearchCatalogDraft,
  type PackagistSearchCatalogDraft,
} from './packagist-search-catalog-draft';
export type PackagistSearchCatalogCard = Omit<PackagistSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const PACKAGIST_SEARCH_TOTAL = 42;
const NAME_RE = /^[a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*$/;
export function validatePackagistSearchCatalogCard(v: unknown): PackagistSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('packagist-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('packagist-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PackagistSearchCatalogDraft;
  const r = verifyPackagistSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`packagist-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate&per_page=3') {
    throw new Error('packagist-search query scope mismatch');
  }
  if (draft.totalResults !== PACKAGIST_SEARCH_TOTAL) {
    throw new Error('packagist-search totalResults must be 42');
  }
  for (const e of draft.entries) {
    if (!NAME_RE.test(e.name)
      || !Number.isInteger(e.downloads) || e.downloads < 0
      || !Number.isInteger(e.favers) || e.favers < 0) {
      throw new Error('packagist-search entry identity incomplete');
    }
    if ('description' in e || 'repository' in e || 'url' in e) {
      throw new Error('packagist-search entry must not carry description/repository/url');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('packagist-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PackagistSearchCatalogDraft };
