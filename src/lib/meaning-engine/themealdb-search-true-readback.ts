// TheMealDB 真读回读校验（CMD254·liudi-real-s2f5-1225）
// 清单复抓 59786B sha 与目录卡全等、totalResults=25 未漂移
// （返回 meals 数组长度 s=chicken 查询口径，样本清单前三条
// 非全部食谱明细）；逐 idMeal 官方 lookup.php?i= 真抓 3/3
// HTTP200，idMeal/strMeal/strCategory/strArea 与目录卡
// match 3/3；样本不收 strInstructions/strIngredient*/
// strMeasure*/strMealThumb/strYoutube。
import type { TheMealDbSearchCatalogCard } from './themealdb-search-catalog-card';
export interface TheMealDbSearchReadbackEntry { idMeal: string; strMeal: string; strCategory: string; strArea: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface TheMealDbSearchTrueReadback { source: 'themealdb-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: TheMealDbSearchReadbackEntry[]; accepted: false; price: null; }
export function validateTheMealDbSearchTrueReadback(card: TheMealDbSearchCatalogCard, rb: any): TheMealDbSearchTrueReadback {
  if (!rb || rb.source !== 'themealdb-search' || rb.trueReadback !== 'done') throw new Error('themealdb-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('themealdb-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 25 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('themealdb-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.idMeal !== c.idMeal || e.strMeal !== c.strMeal || e.strCategory !== c.strCategory || e.strArea !== c.strArea || 'strInstructions' in e || 'strMealThumb' in e || 'strYoutube' in e || Object.keys(e).some((k: string) => k.startsWith('strIngredient') || k.startsWith('strMeasure')) || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`themealdb-search readback entry mismatch ${e.idMeal}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('themealdb-search readback accepted/price');
  return rb as TheMealDbSearchTrueReadback;
}
