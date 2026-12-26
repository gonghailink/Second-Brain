// 意义引擎第一百一十三门 Datamuse 词义关联正式目录卡（CMD254·liudi-real-s2h3-1225）
// 草案证据（hundredthirteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数，
// totalResults=null 诚实不垫数（ml=climate&max=3 查询口径，样本为返回三条，
// 非全部关联词明细）；样本只收 word/score，不收 tags；许可未核、商用不假设。
import {
  verifyDatamuseWordsCatalogDraft,
  type DatamuseWordsCatalogDraft,
} from './datamuse-words-catalog-draft';
export type DatamuseWordsCatalogCard = Omit<DatamuseWordsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateDatamuseWordsCatalogCard(v: unknown): DatamuseWordsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('datamuse-words card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('datamuse-words card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DatamuseWordsCatalogDraft;
  const r = verifyDatamuseWordsCatalogDraft(draft);
  if (!r.ok) throw new Error(`datamuse-words card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'ml=climate&max=3') {
    throw new Error('datamuse-words query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('datamuse-words totalResults must be null (interface gives no total, not padded)');
  }
  for (const e of draft.entries) {
    if (!e.word || !Number.isInteger(e.score) || e.score < 0 || 'tags' in e) {
      throw new Error('datamuse-words entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('datamuse-words fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DatamuseWordsCatalogDraft };
