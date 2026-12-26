// USAspending 真读校验（CMD254·liudi-real-s2aa-1225）：同官方 POST 查询
// 复抓，响应与目录卡样本逐字节一致（同 sha256/1575B），3/3 条目全字段 match。
import type { UsaspendingCatalogCard } from './usaspending-catalog-card';
import type { UsaspendingEntry } from './usaspending-catalog-draft';
export interface UsaspendingTrueReadback { source: 'usaspending'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'done'; checked: 3; matchCount: 3; refetchHttpStatus: 200; refetchBytes: number; refetchSha256: string; entries: UsaspendingEntry[]; accepted: false; price: null; }
export function validateUsaspendingTrueReadback(card: UsaspendingCatalogCard, rb: any): UsaspendingTrueReadback {
  if (!rb || rb.source !== 'usaspending' || rb.verdict !== 'done') throw new Error('usaspending readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('usaspending readback catalog sha mismatch');
  if (rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes || rb.refetchHttpStatus !== 200) throw new Error('usaspending refetch not byte-identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('usaspending readback count');
  rb.entries.forEach((e: any, i: number) => { const c = card.entries[i];
    if (e.awardId !== c.awardId || e.recipientName !== c.recipientName || e.awardingAgency !== c.awardingAgency || e.awardAmount !== c.awardAmount || e.startDate !== c.startDate || e.endDate !== c.endDate) throw new Error(`usaspending readback mismatch ${i}`); });
  if (rb.accepted !== false || rb.price !== null) throw new Error('usaspending readback accepted/price');
  return rb as UsaspendingTrueReadback;
}
