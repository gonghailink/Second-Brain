// Disney 角色目录 真读回读校验（CMD254·liudi-real-s1m59-1225）
// 复抓官方 api.disneyapi.dev/character?pageSize=3，
// HTTP200 1058B，sha 与目录卡全等无漂移，
// id/name match 3/3，实查第一页 3 个角色；
// info.count=3 为 page-size 口径、totalPages=3274，
// 接口未给角色总数字段 refetchTotalResults=null 不垫数，
// ?pageSize=3 口径、非 disneyapi.dev 全集，
// 不收 films/tvShows/imageUrl 明细。
import type { DisneyCharactersCatalogCard } from './disney-characters-catalog-card';
export interface DisneyCharactersReadbackEntry { id: number; name: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DisneyCharactersTrueReadback { source: 'disney-characters'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DisneyCharactersReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDisneyCharactersTrueReadback(card: DisneyCharactersCatalogCard, rb: any): DisneyCharactersTrueReadback {
  if (!rb || rb.source !== 'disney-characters' || rb.trueReadback !== 'done') throw new Error('disney-characters readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('disney-characters readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 1058 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('disney-characters readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`disney-characters readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('?pageSize=3 query scope') || !String(rb.note).includes('not whole disneyapi.dev') || !String(rb.note).includes('id/name only')) throw new Error('disney-characters readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('disney-characters readback accepted/price');
  return rb as DisneyCharactersTrueReadback;
}
