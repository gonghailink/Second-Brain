// 意义引擎第二十七门 Open Food Facts 正式目录卡（CMD254·liudi-real-s1ai-1225）
// 草案证据（twentyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。count=34894 为 chocolates
// 品类查询口径，非全部食品库；许可未核，商用不假设。
import {
  verifyOpenFoodFactsCatalogDraft,
  type OpenFoodFactsCatalogDraft,
} from './open-food-facts-catalog-draft';
export type OpenFoodFactsCatalogCard = Omit<OpenFoodFactsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenFoodFactsCatalogCard(v: unknown): OpenFoodFactsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('open-food-facts card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('open-food-facts card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenFoodFactsCatalogDraft;
  const r = verifyOpenFoodFactsCatalogDraft(draft);
  if (!r.ok) throw new Error(`open-food-facts card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'categories_tags_en=chocolates&page_size=3') {
    throw new Error('open-food-facts query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.code || !e.productName || !e.brands || !e.nutriscoreGrade) {
      throw new Error('open-food-facts entry identity incomplete');
    }
  }
  if (draft.totalResults !== 34894) {
    throw new Error('open-food-facts totalResults must stay query-scoped 34894');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('open-food-facts fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenFoodFactsCatalogDraft };
