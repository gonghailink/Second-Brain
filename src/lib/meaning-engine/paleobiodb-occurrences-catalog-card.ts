// 意义引擎第五十九门 Paleobiology Database 化石产出正式目录卡（CMD254·liudi-real-s6bs-1225）
// 草案证据（fiftyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=710 为
// records_found、base_name=Canis 查询口径，样本为第一页三条，非全部化石
// 产出明细；样本只收 id/taxonName/identifiedName/rank/earlyInterval/
// earlyAgeMa/lateAgeMa，不收采集者与文献个人字段；许可未核，商用不假设。
import {
  verifyPaleobiodbOccurrencesCatalogDraft,
  type PaleobiodbOccurrencesCatalogDraft,
} from './paleobiodb-occurrences-catalog-draft';
export type PaleobiodbOccurrencesCatalogCard = Omit<PaleobiodbOccurrencesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const PALEOBIODB_OCCURRENCES_TOTAL = 710;
export function validatePaleobiodbOccurrencesCatalogCard(v: unknown): PaleobiodbOccurrencesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('paleobiodb-occurrences card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('paleobiodb-occurrences card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PaleobiodbOccurrencesCatalogDraft;
  const r = verifyPaleobiodbOccurrencesCatalogDraft(draft);
  if (!r.ok) throw new Error(`paleobiodb-occurrences card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'occs/list base_name=Canis limit=3 rowcount') {
    throw new Error('paleobiodb-occurrences query scope mismatch');
  }
  if (draft.totalResults !== PALEOBIODB_OCCURRENCES_TOTAL) {
    throw new Error('paleobiodb-occurrences totalResults must be 710');
  }
  for (const e of draft.entries) {
    if (!/^occ:[0-9]+$/.test(e.id)
      || !e.taxonName || !e.identifiedName
      || !Number.isInteger(e.rank) || e.rank <= 0
      || !e.earlyInterval
      || e.earlyAgeMa < e.lateAgeMa || e.lateAgeMa < 0
      || 'collector' in e || 'reference' in e) {
      throw new Error('paleobiodb-occurrences entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('paleobiodb-occurrences fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PaleobiodbOccurrencesCatalogDraft };
