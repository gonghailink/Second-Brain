// 意义引擎第一百三十二门 Open Trivia DB 全局计数正式目录卡（CMD254·liudi-real-s6j7-1225）
// 草案证据（hundredthirtytwo-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=21783 为
// overall.total_num_of_questions 全局计数口径，样本前三类（categoryId 9/10/11）
// 非全部 24 类明细；overall 分项和与总数差 17 如实留痕不垫平；
// 样本只收类目计数，不收题目/答案内容；许可 unchecked、商用不假设。
import {
  verifyOpenTdbCountsCatalogDraft,
  type OpenTdbCountsCatalogDraft,
} from './opentdb-counts-catalog-draft';
export type OpenTdbCountsCatalogCard = Omit<OpenTdbCountsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [9, 10, 11];
export function validateOpenTdbCountsCatalogCard(v: unknown): OpenTdbCountsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('opentdb-counts card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('opentdb-counts card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenTdbCountsCatalogDraft;
  const r = verifyOpenTdbCountsCatalogDraft(draft);
  if (!r.ok) throw new Error(`opentdb-counts card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'api_count_global') {
    throw new Error('opentdb-counts query scope mismatch');
  }
  if (draft.totalResults !== 21783) {
    throw new Error('opentdb-counts totalResults must stay 21783 global-count scope');
  }
  const ids = draft.entries.map((e) => e.categoryId);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('opentdb-counts entry categoryIds incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['question', 'answer', 'correct_answer', 'incorrect_answers', 'category']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`opentdb-counts entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('opentdb-counts fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenTdbCountsCatalogDraft };
