// 意义引擎第一百一十五门 TheCocktailDB 鸡尾酒检索正式目录卡（CMD254·liudi-real-s3h2-1225）
// 草案证据（hundredfifteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=6 为 drinks 数组长度、
// s=margarita 查询口径，样本为返回清单前三条，非全部鸡尾酒明细；
// 样本只收 idDrink/name/category/alcoholic/glass，
// 不收 instructions/ingredients/measures/thumb；许可未核、商用不假设。
import {
  verifyTheCocktailDbSearchCatalogDraft,
  type TheCocktailDbSearchCatalogDraft,
} from './thecocktaildb-search-catalog-draft';
export type TheCocktailDbSearchCatalogCard = Omit<TheCocktailDbSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateTheCocktailDbSearchCatalogCard(v: unknown): TheCocktailDbSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('thecocktaildb-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('thecocktaildb-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as TheCocktailDbSearchCatalogDraft;
  const r = verifyTheCocktailDbSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`thecocktaildb-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 's=margarita') {
    throw new Error('thecocktaildb-search query scope mismatch');
  }
  if (draft.totalResults !== 6) {
    throw new Error('thecocktaildb-search totalResults must be 6 (drinks array length, s=margarita scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!e.idDrink || !e.name || !e.category || !e.alcoholic || !e.glass) {
      throw new Error('thecocktaildb-search entry identity incomplete');
    }
    for (const k of ['instructions', 'ingredients', 'measures', 'thumb']) {
      if (k in (e as unknown as Record<string, unknown>)) {
        throw new Error(`thecocktaildb-search entry must not carry ${k}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('thecocktaildb-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { TheCocktailDbSearchCatalogDraft };
