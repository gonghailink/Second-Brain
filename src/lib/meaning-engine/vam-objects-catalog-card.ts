// 意义引擎第七十五门 V&A 博物馆藏品搜索正式目录卡（CMD254·liudi-real-s3bx-1225）
// 草案证据（seventyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=476 为
// info.record_count 精确计数、q=climate 查询口径，样本为第一页三条，
// 非全部藏品明细；样本只收 systemNumber/accessionNumber/objectType/
// availableToBook，不收图片与地点明细，primaryTitle 等样本为空不垫数；
// 许可未核，商用不假设。
import {
  verifyVamCatalogDraft,
  type VamCatalogDraft,
} from './vam-objects-catalog-draft';
export type VamCatalogCard = Omit<VamCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const VAM_TOTAL = 476;
const SYSTEM_RE = /^O[0-9]+$/;
export function validateVamCatalogCard(v: unknown): VamCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('vam card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('vam card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as VamCatalogDraft;
  const r = verifyVamCatalogDraft(draft);
  if (!r.ok) throw new Error(`vam card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'objects/search?q=climate&page_size=3') {
    throw new Error('vam query scope mismatch');
  }
  if (draft.totalResults !== VAM_TOTAL) {
    throw new Error('vam totalResults must be 476');
  }
  for (const e of draft.entries) {
    if (!SYSTEM_RE.test(e.systemNumber)
      || !e.accessionNumber
      || !e.objectType
      || typeof e.availableToBook !== 'boolean'
      || 'primaryTitle' in e
      || '_primaryImageId' in e) {
      throw new Error('vam entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('vam fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { VamCatalogDraft };
