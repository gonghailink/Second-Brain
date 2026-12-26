// Rick and Morty 真读回读校验（CMD254·liudi-real-s1h2-1225）
// 清单复抓 19497B sha 与目录卡全等、totalResults=826 未漂移
// （info.count 全部角色口径，样本第一页前三条非全部角色
// 明细）；逐 id 官方 /api/character/{id} 真抓 3/3 HTTP200，
// id/name/status/species/gender 与目录卡 match 3/3；样本不收
// origin/location/image/episode/url/created/type。
import type { RickAndMortyCharactersCatalogCard } from './rickandmorty-characters-catalog-card';
export interface RickAndMortyCharactersReadbackEntry { id: number; name: string; status: string; species: string; gender: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface RickAndMortyCharactersTrueReadback { source: 'rickandmorty-characters'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: RickAndMortyCharactersReadbackEntry[]; accepted: false; price: null; }
export function validateRickAndMortyCharactersTrueReadback(card: RickAndMortyCharactersCatalogCard, rb: any): RickAndMortyCharactersTrueReadback {
  if (!rb || rb.source !== 'rickandmorty-characters' || rb.trueReadback !== 'done') throw new Error('rickandmorty-characters readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('rickandmorty-characters readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 826 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('rickandmorty-characters readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.status !== c.status || e.species !== c.species || e.gender !== c.gender || 'origin' in e || 'location' in e || 'image' in e || 'episode' in e || 'url' in e || 'created' in e || 'type' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`rickandmorty-characters readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('rickandmorty-characters readback accepted/price');
  return rb as RickAndMortyCharactersTrueReadback;
}
