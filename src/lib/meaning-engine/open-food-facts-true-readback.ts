// Open Food Facts 真读回读校验（CMD254·liudi-real-s1aj-1225）
// 逐 code 官方 api/v2/product/{code}.json 真抓，目录卡全字段 match 3/3。
import type { OpenFoodFactsCatalogCard } from './open-food-facts-catalog-card';
import type { OpenFoodFactsEntry } from './open-food-facts-catalog-draft';
export interface OpenFoodFactsReadbackEntry extends OpenFoodFactsEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface OpenFoodFactsTrueReadback { source: 'open-food-facts'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: OpenFoodFactsReadbackEntry[]; accepted: false; price: null; }
export function validateOpenFoodFactsTrueReadback(card: OpenFoodFactsCatalogCard, rb: any): OpenFoodFactsTrueReadback {
  if (!rb || rb.source !== 'open-food-facts' || rb.trueReadback !== 'done') throw new Error('open-food-facts readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('open-food-facts readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('open-food-facts readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.productName !== c.productName || e.brands !== c.brands || e.nutriscoreGrade !== c.nutriscoreGrade || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`open-food-facts readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('open-food-facts readback accepted/price');
  return rb as OpenFoodFactsTrueReadback;
}
