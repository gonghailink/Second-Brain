// 意义引擎第七十二门 data.gov.uk 英国政府数据目录正式目录卡（CMD254·liudi-real-s3bt-1225）
// 草案证据（seventysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=5819 为
// package_search?q=climate 查询口径（result.count），样本为第一页三条，
// 非全部数据集明细；样本只收 id/name/title/organizationTitle/numResources/
// metadataModified/licenseId，不收 creator_user_id 与 notes；许可未核，
// 商用不假设。
import {
  verifyDatagovukCatalogDraft,
  type DatagovukCatalogDraft,
} from './datagovuk-packages-catalog-draft';
export type DatagovukCatalogCard = Omit<DatagovukCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DATAGOVUK_TOTAL = 5819;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/;
export function validateDatagovukCatalogCard(v: unknown): DatagovukCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('datagovuk card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('datagovuk card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DatagovukCatalogDraft;
  const r = verifyDatagovukCatalogDraft(draft);
  if (!r.ok) throw new Error(`datagovuk card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'package_search?q=climate&rows=3') {
    throw new Error('datagovuk query scope mismatch');
  }
  if (draft.totalResults !== DATAGOVUK_TOTAL) {
    throw new Error('datagovuk totalResults must be 5819');
  }
  for (const e of draft.entries) {
    if (!UUID_RE.test(e.id)
      || !NAME_RE.test(e.name)
      || !e.title
      || !e.organizationTitle
      || !DATE_RE.test(e.metadataModified)
      || !Number.isInteger(e.numResources)
      || e.numResources < 0
      || 'creatorUserId' in e
      || 'creator_user_id' in e
      || 'notes' in e) {
      throw new Error('datagovuk entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('datagovuk fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DatagovukCatalogDraft };
