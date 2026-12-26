// CatFact 真读回读校验（CMD254·liudi-real-s1h6-1225）
// 清单复抓 1877B sha 与目录卡全等、totalResults=98 未漂移
// （total、全部猫品种口径，样本第一页前三条非全部品种明细）；
// 官方无逐品种端点，逐条经 /breeds?limit=1&page=1..3 分页真抓
// 3/3 HTTP200，breed/country/origin/coat/pattern 与目录卡
// match 3/3；样本只收 breed/country/origin/coat/pattern，
// 不收分页 links。
import type { CatFactBreedsCatalogCard } from './catfact-breeds-catalog-card';
export interface CatFactBreedsReadbackEntry { breed: string; country: string; origin: string; coat: string; pattern: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CatFactBreedsTrueReadback { source: 'catfact-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CatFactBreedsReadbackEntry[]; accepted: false; price: null; }
export function validateCatFactBreedsTrueReadback(card: CatFactBreedsCatalogCard, rb: any): CatFactBreedsTrueReadback {
  if (!rb || rb.source !== 'catfact-breeds' || rb.trueReadback !== 'done') throw new Error('catfact-breeds readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('catfact-breeds readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 98 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('catfact-breeds readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.breed !== c.breed || e.country !== c.country || e.origin !== c.origin || e.coat !== c.coat || e.pattern !== c.pattern || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`catfact-breeds readback entry mismatch ${e.breed}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('catfact-breeds readback accepted/price');
  return rb as CatFactBreedsTrueReadback;
}
