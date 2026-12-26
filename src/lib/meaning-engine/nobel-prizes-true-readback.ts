// Nobel Prize 真读回读校验（CMD254·liudi-real-s2f9-1225）
// 清单复抓 4208B sha 与目录卡全等、totalResults=688 未漂移
// （meta.count 全部奖项口径，样本第一页前三条非全部奖项
// 明细）；逐奖项官方 /2.1/nobelPrize/{cat}/{year} 真抓
// 3/3 HTTP200，id/awardYear/category/dateAwarded/prizeAmount/
// laureateCount 与目录卡 match 3/3；样本不收 laureates/
// motivation/links/prizeAmountAdjusted。
import type { NobelPrizesCatalogCard } from './nobel-prizes-catalog-card';
export interface NobelPrizesReadbackEntry { id: string; awardYear: string; category: string; dateAwarded: string; prizeAmount: number; laureateCount: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NobelPrizesTrueReadback { source: 'nobel-prizes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: NobelPrizesReadbackEntry[]; accepted: false; price: null; }
export function validateNobelPrizesTrueReadback(card: NobelPrizesCatalogCard, rb: any): NobelPrizesTrueReadback {
  if (!rb || rb.source !== 'nobel-prizes' || rb.trueReadback !== 'done') throw new Error('nobel-prizes readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('nobel-prizes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 688 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nobel-prizes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.awardYear !== c.awardYear || e.category !== c.category || e.dateAwarded !== c.dateAwarded || e.prizeAmount !== c.prizeAmount || e.laureateCount !== c.laureateCount || 'laureates' in e || 'motivation' in e || 'links' in e || 'prizeAmountAdjusted' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`nobel-prizes readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nobel-prizes readback accepted/price');
  return rb as NobelPrizesTrueReadback;
}
