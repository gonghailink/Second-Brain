// 意义引擎第一百二十二门 Fruityvice 水果营养分类正式目录卡（CMD254·liudi-real-s1i4-1225）
// 草案证据（hundredtwentytwo-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=49 为返回数组
// 长度、fruit/all 口径，样本为前三条，非全部明细；样本只收
// id/name/family/order/genus/calories/sugar，不收其余营养明细；
// 许可 unchecked、商用不假设。
import {
  verifyFruityviceFruitsCatalogDraft,
  type FruityviceFruitsCatalogDraft,
} from './fruityvice-fruits-catalog-draft';
export type FruityviceFruitsCatalogCard = Omit<FruityviceFruitsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateFruityviceFruitsCatalogCard(v: unknown): FruityviceFruitsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('fruityvice-fruits card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('fruityvice-fruits card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FruityviceFruitsCatalogDraft;
  const r = verifyFruityviceFruitsCatalogDraft(draft);
  if (!r.ok) throw new Error(`fruityvice-fruits card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'fruit/all') {
    throw new Error('fruityvice-fruits query scope mismatch');
  }
  if (draft.totalResults !== 49) {
    throw new Error('fruityvice-fruits totalResults scope mismatch');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify([52, 3, 1])) {
    throw new Error('fruityvice-fruits entry ids incomplete');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.family || !e.order || !e.genus) {
      throw new Error('fruityvice-fruits entry identity incomplete');
    }
    for (const banned of ['nutritions', 'fat', 'protein', 'carbohydrates']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`fruityvice-fruits entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('fruityvice-fruits fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FruityviceFruitsCatalogDraft };
