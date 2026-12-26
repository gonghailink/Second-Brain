// Fruityvice 水果真读回读校验（CMD254·liudi-real-s1i5-1225）
// 官方端点复抓 HTTP200 8531B sha 与目录卡全等、
// totalResults=49（返回数组长度、fruit/all 口径）未漂移；
// 前三条 id/name/family/order/genus/calories/sugar 与目录卡
// match 3/3；样本不收其余营养明细。
import type { FruityviceFruitsCatalogCard } from './fruityvice-fruits-catalog-card';
export interface FruityviceFruitsReadbackEntry { id: number; name: string; family: string; order: string; genus: string; calories: number; sugar: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface FruityviceFruitsTrueReadback { source: 'fruityvice-fruits'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: FruityviceFruitsReadbackEntry[]; accepted: false; price: null; }
export function validateFruityviceFruitsTrueReadback(card: FruityviceFruitsCatalogCard, rb: any): FruityviceFruitsTrueReadback {
  if (!rb || rb.source !== 'fruityvice-fruits' || rb.trueReadback !== 'done') throw new Error('fruityvice-fruits readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('fruityvice-fruits readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 49 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('fruityvice-fruits readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.family !== c.family || e.order !== c.order || e.genus !== c.genus || e.calories !== c.calories || e.sugar !== c.sugar || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`fruityvice-fruits readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('fruityvice-fruits readback accepted/price');
  return rb as FruityviceFruitsTrueReadback;
}
