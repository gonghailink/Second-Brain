// PokéAPI 宝可梦物种真读回读校验（CMD254·liudi-real-s2e2-1225）
// 清单复抓 297B sha 与目录卡全等、totalResults=1351 未漂移
// （count 字段 pokemon 清单口径，样本清单前三条非全部宝可梦
// 明细）；逐 id 官方 /api/v2/pokemon/{id}/ 真抓 3/3 HTTP200，
// id/name 与目录卡 match 3/3；样本不收 url/next/previous。
import type { PokeapiPokemonCatalogCard } from './pokeapi-pokemon-catalog-card';
export interface PokeapiReadbackEntry { id: number; name: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PokeapiTrueReadback { source: 'pokeapi-pokemon'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: PokeapiReadbackEntry[]; accepted: false; price: null; }
export function validatePokeapiTrueReadback(card: PokeapiPokemonCatalogCard, rb: any): PokeapiTrueReadback {
  if (!rb || rb.source !== 'pokeapi-pokemon' || rb.trueReadback !== 'done') throw new Error('pokeapi-pokemon readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('pokeapi-pokemon readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 1351 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('pokeapi-pokemon readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || 'url' in e || 'next' in e || 'previous' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`pokeapi-pokemon readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('pokeapi-pokemon readback accepted/price');
  return rb as PokeapiTrueReadback;
}
