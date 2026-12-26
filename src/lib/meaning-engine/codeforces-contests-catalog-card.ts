// 意义引擎第一百二十一门 Codeforces Contests 竞赛目录正式目录卡（CMD254·liudi-real-s6i4-1225）
// 草案证据（hundredtwentyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=2185 为 result 数组
// 长度、gym=false 口径，样本为前三条，非全部竞赛明细；样本只收
// id/name/type/phase/durationSeconds/startTimeSeconds，不收
// frozen/relativeTimeSeconds（相对时间漂移）；许可 unchecked、商用不假设。
import {
  verifyCodeforcesContestsCatalogDraft,
  type CodeforcesContestsCatalogDraft,
} from './codeforces-contests-catalog-draft';
export type CodeforcesContestsCatalogCard = Omit<CodeforcesContestsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateCodeforcesContestsCatalogCard(v: unknown): CodeforcesContestsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('codeforces-contests card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('codeforces-contests card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CodeforcesContestsCatalogDraft;
  const r = verifyCodeforcesContestsCatalogDraft(draft);
  if (!r.ok) throw new Error(`codeforces-contests card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'gym=false') {
    throw new Error('codeforces-contests query scope mismatch');
  }
  if (draft.totalResults !== 2185) {
    throw new Error('codeforces-contests totalResults scope mismatch');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify([2307, 2306, 2301])) {
    throw new Error('codeforces-contests entry ids incomplete');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.type || !e.phase) {
      throw new Error('codeforces-contests entry identity incomplete');
    }
    for (const banned of ['frozen', 'relativeTimeSeconds']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`codeforces-contests entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('codeforces-contests fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CodeforcesContestsCatalogDraft };
