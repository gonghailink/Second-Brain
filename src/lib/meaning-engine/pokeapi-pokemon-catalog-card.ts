// 意义引擎第九十七门 PokéAPI 宝可梦物种正式目录卡（CMD254·liudi-real-s2e1-1225）
// 草案证据（ninetyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1351 为 count
// 字段 pokemon 清单口径，样本为清单前三条，非全部宝可梦明细；样本只收
// id/name（id 由结果 url 尾段解析，url 本身不收），next/previous 不收；
// 许可未核、商用不假设。
import {
  verifyPokeapiPokemonCatalogDraft,
  type PokeapiPokemonCatalogDraft,
} from './pokeapi-pokemon-catalog-draft';
export type PokeapiPokemonCatalogCard = Omit<PokeapiPokemonCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const NAME_RE = /^[a-z0-9-]+$/;
export function validatePokeapiPokemonCatalogCard(v: unknown): PokeapiPokemonCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('pokeapi-pokemon card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('pokeapi-pokemon card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PokeapiPokemonCatalogDraft;
  const r = verifyPokeapiPokemonCatalogDraft(draft);
  if (!r.ok) throw new Error(`pokeapi-pokemon card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'pokemon?limit=3') {
    throw new Error('pokeapi-pokemon query scope mismatch');
  }
  if (draft.totalResults !== 1351) {
    throw new Error('pokeapi-pokemon totalResults must be 1351 (count, pokemon list scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !NAME_RE.test(e.name)
      || 'url' in e || 'next' in e || 'previous' in e) {
      throw new Error('pokeapi-pokemon entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('pokeapi-pokemon fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PokeapiPokemonCatalogDraft };
