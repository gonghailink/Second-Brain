// 意义引擎第一百零五门 TheMealDB 食谱检索正式目录卡（CMD254·liudi-real-s2f4-1225）
// 草案证据（hundredfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=25 为返回 meals
// 数组长度、s=chicken 查询口径，样本为清单前三条，非全部食谱明细；
// 样本只收 idMeal/strMeal/strCategory/strArea，不收
// strInstructions/strIngredient*/strMeasure*/strMealThumb/strYoutube；
// 许可未核、商用不假设。
import {
  verifyTheMealDbSearchCatalogDraft,
  type TheMealDbSearchCatalogDraft,
} from './themealdb-search-catalog-draft';
export type TheMealDbSearchCatalogCard = Omit<TheMealDbSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateTheMealDbSearchCatalogCard(v: unknown): TheMealDbSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('themealdb-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('themealdb-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as TheMealDbSearchCatalogDraft;
  const r = verifyTheMealDbSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`themealdb-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 's=chicken') {
    throw new Error('themealdb-search query scope mismatch');
  }
  if (draft.totalResults !== 25) {
    throw new Error('themealdb-search totalResults must be 25 (returned meals array length, s=chicken scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!/^\d+$/.test(e.idMeal) || !e.strMeal || !e.strCategory || !e.strArea
      || 'strInstructions' in e || 'strMealThumb' in e || 'strYoutube' in e
      || Object.keys(e).some((k) => k.startsWith('strIngredient') || k.startsWith('strMeasure'))) {
      throw new Error('themealdb-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('themealdb-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { TheMealDbSearchCatalogDraft };
