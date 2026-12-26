// 意义引擎第一百零七门 SWAPI 星舰检索正式目录卡（CMD254·liudi-real-s1g6-1225）
// 草案证据（hundredseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=15 为
// count、search=star 查询口径，样本为第一页前三条，非全部星舰明细；
// 样本只收 id/name/model/manufacturer/starshipClass/hyperdriveRating，
// 不收 pilots/films/cost/crew/passengers；许可未核、商用不假设。
import {
  verifySwapiStarshipsCatalogDraft,
  type SwapiStarshipsCatalogDraft,
} from './swapi-starships-catalog-draft';
export type SwapiStarshipsCatalogCard = Omit<SwapiStarshipsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateSwapiStarshipsCatalogCard(v: unknown): SwapiStarshipsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('swapi-starships card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('swapi-starships card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SwapiStarshipsCatalogDraft;
  const r = verifySwapiStarshipsCatalogDraft(draft);
  if (!r.ok) throw new Error(`swapi-starships card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search=star') {
    throw new Error('swapi-starships query scope mismatch');
  }
  if (draft.totalResults !== 15) {
    throw new Error('swapi-starships totalResults must be 15 (count, search=star scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!/^\d+$/.test(e.id) || !e.name || !e.model || !e.manufacturer
      || !e.starshipClass || !e.hyperdriveRating
      || 'pilots' in e || 'films' in e || 'cost' in e
      || 'crew' in e || 'passengers' in e) {
      throw new Error('swapi-starships entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('swapi-starships fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SwapiStarshipsCatalogDraft };
