// 意义引擎第一百一十四门 CatFact 猫品种正式目录卡（CMD254·liudi-real-s1h5-1225）
// 草案证据（hundredfourteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=98 为 total、
// 全部猫品种口径，样本为第一页前三条，非全部品种明细；
// 样本只收 breed/country/origin/coat/pattern，不收分页 links；许可未核、商用不假设。
import {
  verifyCatFactBreedsCatalogDraft,
  type CatFactBreedsCatalogDraft,
} from './catfact-breeds-catalog-draft';
export type CatFactBreedsCatalogCard = Omit<CatFactBreedsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateCatFactBreedsCatalogCard(v: unknown): CatFactBreedsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('catfact-breeds card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('catfact-breeds card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CatFactBreedsCatalogDraft;
  const r = verifyCatFactBreedsCatalogDraft(draft);
  if (!r.ok) throw new Error(`catfact-breeds card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3') {
    throw new Error('catfact-breeds query scope mismatch');
  }
  if (draft.totalResults !== 98) {
    throw new Error('catfact-breeds totalResults must be 98 (total, all-breeds scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!e.breed || !e.country || !e.origin || !e.coat || !e.pattern) {
      throw new Error('catfact-breeds entry identity incomplete');
    }
    if ('links' in (e as unknown as Record<string, unknown>)) {
      throw new Error('catfact-breeds entry must not carry pagination links');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('catfact-breeds fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CatFactBreedsCatalogDraft };
