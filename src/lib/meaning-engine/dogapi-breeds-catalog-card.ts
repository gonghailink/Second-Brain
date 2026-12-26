// 意义引擎第一百门 Dog API 犬种正式目录卡（CMD254·liudi-real-s2e5-1225）
// 草案证据（hundredth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=283 为
// meta.pagination.records 犬种清单口径，样本为清单前三条，非全部犬种
// 明细；样本只收 id/name/lifeMin/lifeMax/hypoallergenic，不收
// description/weight/relationships/links；许可未核、商用不假设。
import {
  verifyDogapiBreedsCatalogDraft,
  type DogapiBreedsCatalogDraft,
} from './dogapi-breeds-catalog-draft';
export type DogapiBreedsCatalogCard = Omit<DogapiBreedsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateDogapiBreedsCatalogCard(v: unknown): DogapiBreedsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('dogapi-breeds card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('dogapi-breeds card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DogapiBreedsCatalogDraft;
  const r = verifyDogapiBreedsCatalogDraft(draft);
  if (!r.ok) throw new Error(`dogapi-breeds card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'breeds?page[size]=3') {
    throw new Error('dogapi-breeds query scope mismatch');
  }
  if (draft.totalResults !== 283) {
    throw new Error('dogapi-breeds totalResults must be 283 (meta.pagination.records, breed list scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!UUID_RE.test(e.id) || !e.name
      || !Number.isInteger(e.lifeMin) || !Number.isInteger(e.lifeMax)
      || e.lifeMin <= 0 || e.lifeMax < e.lifeMin
      || typeof e.hypoallergenic !== 'boolean'
      || 'description' in e || 'weight' in e || 'relationships' in e || 'links' in e) {
      throw new Error('dogapi-breeds entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('dogapi-breeds fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DogapiBreedsCatalogDraft };
