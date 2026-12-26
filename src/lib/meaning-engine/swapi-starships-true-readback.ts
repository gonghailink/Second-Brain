// SWAPI 真读回读校验（CMD254·liudi-real-s1g7-1225）
// 清单复抓 5784B sha 与目录卡全等、totalResults=15 未漂移
// （count search=star 查询口径，样本第一页前三条非全部星舰
// 明细）；逐 id 官方 /api/starships/{id}/ 真抓 3/3 HTTP200，
// id/name/model/manufacturer/starshipClass/hyperdriveRating
// 与目录卡 match 3/3；样本不收 pilots/films/cost/crew/passengers。
import type { SwapiStarshipsCatalogCard } from './swapi-starships-catalog-card';
export interface SwapiStarshipsReadbackEntry { id: string; name: string; model: string; manufacturer: string; starshipClass: string; hyperdriveRating: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SwapiStarshipsTrueReadback { source: 'swapi-starships'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: SwapiStarshipsReadbackEntry[]; accepted: false; price: null; }
export function validateSwapiStarshipsTrueReadback(card: SwapiStarshipsCatalogCard, rb: any): SwapiStarshipsTrueReadback {
  if (!rb || rb.source !== 'swapi-starships' || rb.trueReadback !== 'done') throw new Error('swapi-starships readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('swapi-starships readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 15 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('swapi-starships readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.model !== c.model || e.manufacturer !== c.manufacturer || e.starshipClass !== c.starshipClass || e.hyperdriveRating !== c.hyperdriveRating || 'pilots' in e || 'films' in e || 'cost' in e || 'crew' in e || 'passengers' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`swapi-starships readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('swapi-starships readback accepted/price');
  return rb as SwapiStarshipsTrueReadback;
}
