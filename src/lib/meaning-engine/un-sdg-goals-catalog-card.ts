// 意义引擎第六十二门 UN SDG 目标目录正式目录卡（CMD254·liudi-real-s6bw-1225）
// 草案证据（sixtysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=17 为
// Goal/List includechildren=false 返回数组长度、目标清单口径，样本为前三条，
// 非全部目标明细展开；样本只收 code/title/uri，不收 description 长文；
// 许可未核，商用不假设。
import {
  verifyUnSdgGoalsCatalogDraft,
  type UnSdgGoalsCatalogDraft,
} from './un-sdg-goals-catalog-draft';
export type UnSdgGoalsCatalogCard = Omit<UnSdgGoalsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const UN_SDG_GOALS_TOTAL = 17;
export function validateUnSdgGoalsCatalogCard(v: unknown): UnSdgGoalsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('un-sdg-goals card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('un-sdg-goals card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UnSdgGoalsCatalogDraft;
  const r = verifyUnSdgGoalsCatalogDraft(draft);
  if (!r.ok) throw new Error(`un-sdg-goals card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Goal/List includechildren=false') {
    throw new Error('un-sdg-goals query scope mismatch');
  }
  if (draft.totalResults !== UN_SDG_GOALS_TOTAL) {
    throw new Error('un-sdg-goals totalResults must be 17');
  }
  for (const e of draft.entries) {
    if (!/^[0-9]+$/.test(e.code)
      || !e.title
      || e.uri !== `/v1/sdg/Goal/${e.code}`
      || 'description' in e) {
      throw new Error('un-sdg-goals entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('un-sdg-goals fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UnSdgGoalsCatalogDraft };
