// TheCocktailDB 真读回读校验（CMD254·liudi-real-s3h3-1225）
// 清单复抓 17762B sha 与目录卡全等、totalResults=6 未漂移
// （drinks 数组长度、s=margarita 查询口径，样本返回清单前三条
// 非全部鸡尾酒明细）；逐条经 lookup.php?i=<idDrink> 真抓
// 3/3 HTTP200，idDrink/name/category/alcoholic/glass 与目录卡
// match 3/3；样本只收该五字段，不收
// instructions/ingredients/measures/thumb。
import type { TheCocktailDbSearchCatalogCard } from './thecocktaildb-search-catalog-card';
export interface TheCocktailDbSearchReadbackEntry { idDrink: string; name: string; category: string; alcoholic: string; glass: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface TheCocktailDbSearchTrueReadback { source: 'thecocktaildb-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: TheCocktailDbSearchReadbackEntry[]; accepted: false; price: null; }
export function validateTheCocktailDbSearchTrueReadback(card: TheCocktailDbSearchCatalogCard, rb: any): TheCocktailDbSearchTrueReadback {
  if (!rb || rb.source !== 'thecocktaildb-search' || rb.trueReadback !== 'done') throw new Error('thecocktaildb-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('thecocktaildb-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 6 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('thecocktaildb-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.idDrink !== c.idDrink || e.name !== c.name || e.category !== c.category || e.alcoholic !== c.alcoholic || e.glass !== c.glass || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`thecocktaildb-search readback entry mismatch ${e.idDrink}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('thecocktaildb-search readback accepted/price');
  return rb as TheCocktailDbSearchTrueReadback;
}
