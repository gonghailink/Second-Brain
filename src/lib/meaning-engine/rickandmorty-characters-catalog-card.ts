// 意义引擎第一百一十门 Rick and Morty 角色名录正式目录卡（CMD254·liudi-real-s1h1-1225）
// 草案证据（hundredtenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=826 为 info.count、
// 全部角色口径，样本为第一页前三条，非全部角色明细；
// 样本只收 id/name/status/species/gender，
// 不收 origin/location/image/episode/url/created/type；许可未核、商用不假设。
import {
  verifyRickAndMortyCharactersCatalogDraft,
  type RickAndMortyCharactersCatalogDraft,
} from './rickandmorty-characters-catalog-draft';
export type RickAndMortyCharactersCatalogCard = Omit<RickAndMortyCharactersCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateRickAndMortyCharactersCatalogCard(v: unknown): RickAndMortyCharactersCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('rickandmorty-characters card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('rickandmorty-characters card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as RickAndMortyCharactersCatalogDraft;
  const r = verifyRickAndMortyCharactersCatalogDraft(draft);
  if (!r.ok) throw new Error(`rickandmorty-characters card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'page=1') {
    throw new Error('rickandmorty-characters query scope mismatch');
  }
  if (draft.totalResults !== 826) {
    throw new Error('rickandmorty-characters totalResults must be 826 (info.count, all-characters scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name || !e.status || !e.species || !e.gender
      || 'origin' in e || 'location' in e || 'image' in e || 'episode' in e
      || 'url' in e || 'created' in e || 'type' in e) {
      throw new Error('rickandmorty-characters entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('rickandmorty-characters fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { RickAndMortyCharactersCatalogDraft };
