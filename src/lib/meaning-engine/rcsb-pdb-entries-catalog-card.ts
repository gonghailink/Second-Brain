// 意义引擎第八十四门 RCSB PDB 结构条目检索正式目录卡（CMD254·liudi-real-s1e0-1225）
// 草案证据（eightyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=97555 为
// total_count resolution_combined<2 查询口径，样本为第一页三条，非全部
// 条目明细；样本只收 identifier/score，不收 query_id；许可未核，商用不假设。
import {
  verifyRcsbPdbEntriesCatalogDraft,
  type RcsbPdbEntriesCatalogDraft,
} from './rcsb-pdb-entries-catalog-draft';
export type RcsbCatalogCard = Omit<RcsbPdbEntriesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const RCSB_TOTAL = 97555;
const ID_RE = /^[0-9][A-Za-z0-9]{3}$/;
export function validateRcsbCatalogCard(v: unknown): RcsbCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('rcsb card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('rcsb card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as RcsbPdbEntriesCatalogDraft;
  const r = verifyRcsbPdbEntriesCatalogDraft(draft);
  if (!r.ok) throw new Error(`rcsb card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'rcsb_entry_info.resolution_combined less 2, return_type=entry, rows=3') {
    throw new Error('rcsb query scope mismatch');
  }
  if (draft.totalResults !== RCSB_TOTAL) {
    throw new Error('rcsb totalResults must be 97555');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.identifier)
      || typeof e.score !== 'number' || !Number.isFinite(e.score)
      || 'query_id' in e) {
      throw new Error('rcsb entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('rcsb fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { RcsbPdbEntriesCatalogDraft };
