// 意义引擎第六十七门 Zenodo 研究仓记录正式目录卡（CMD254·liudi-real-s1c0-1225）
// 草案证据（sixtyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=126095 为
// hits.total q=climate 查询口径，样本为第一页三条，非全部记录明细；
// 样本只收 id/doi/title/publicationDate/resourceType/accessRight/
// licenseId/fileCount，不收 creators/description/文件链接；
// 许可未核（逐记录 licenseId 如实登记），商用不假设。
import {
  verifyZenodoRecordsCatalogDraft,
  type ZenodoRecordsCatalogDraft,
} from './zenodo-records-catalog-draft';
export type ZenodoRecordsCatalogCard = Omit<ZenodoRecordsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ZENODO_RECORDS_TOTAL = 126095;
export function validateZenodoRecordsCatalogCard(v: unknown): ZenodoRecordsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('zenodo-records card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('zenodo-records card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ZenodoRecordsCatalogDraft;
  const r = verifyZenodoRecordsCatalogDraft(draft);
  if (!r.ok) throw new Error(`zenodo-records card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'records?q=climate&size=3') {
    throw new Error('zenodo-records query scope mismatch');
  }
  if (draft.totalResults !== ZENODO_RECORDS_TOTAL) {
    throw new Error('zenodo-records totalResults must be 126095');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0
      || !/^10\.5281\/zenodo\.\d+$/.test(e.doi)
      || !e.title
      || !/^\d{4}-\d{2}-\d{2}$/.test(e.publicationDate)
      || !e.resourceType
      || !e.accessRight
      || (e.licenseId !== null && !e.licenseId)
      || !Number.isInteger(e.fileCount) || e.fileCount < 0
      || 'creators' in e
      || 'description' in e
      || 'files' in e) {
      throw new Error('zenodo-records entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('zenodo-records fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ZenodoRecordsCatalogDraft };
