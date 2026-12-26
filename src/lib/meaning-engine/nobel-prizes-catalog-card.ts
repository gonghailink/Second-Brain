// 意义引擎第一百零九门 Nobel Prize 奖项目录正式目录卡（CMD254·liudi-real-s2f8-1225）
// 草案证据（hundredninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=688 为
// meta.count 全部奖项口径，样本为第一页前三条，非全部奖项明细；
// 样本只收 id/awardYear/category/dateAwarded/prizeAmount/laureateCount，
// 不收 laureate 姓名/motivation/links/prizeAmountAdjusted；
// 许可未核（meta 载 terms/license 链接未核正文）、商用不假设。
import {
  verifyNobelPrizesCatalogDraft,
  type NobelPrizesCatalogDraft,
} from './nobel-prizes-catalog-draft';
export type NobelPrizesCatalogCard = Omit<NobelPrizesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNobelPrizesCatalogCard(v: unknown): NobelPrizesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nobel-prizes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nobel-prizes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NobelPrizesCatalogDraft;
  const r = verifyNobelPrizesCatalogDraft(draft);
  if (!r.ok) throw new Error(`nobel-prizes card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3') {
    throw new Error('nobel-prizes query scope mismatch');
  }
  if (draft.totalResults !== 688) {
    throw new Error('nobel-prizes totalResults must be 688 (meta.count all-prizes scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!/^[a-z]{3}-\d{4}$/.test(e.id) || !/^\d{4}$/.test(e.awardYear)
      || !e.category || !/^\d{4}-\d{2}-\d{2}$/.test(e.dateAwarded)
      || !Number.isInteger(e.prizeAmount) || e.prizeAmount <= 0
      || !Number.isInteger(e.laureateCount) || e.laureateCount <= 0
      || 'laureates' in e || 'motivation' in e || 'links' in e
      || 'prizeAmountAdjusted' in e) {
      throw new Error('nobel-prizes entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nobel-prizes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NobelPrizesCatalogDraft };
