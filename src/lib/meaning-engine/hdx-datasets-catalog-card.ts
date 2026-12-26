// 意义引擎第五十七门 HDX 人道数据集目录正式目录卡（CMD254·liudi-real-s1bo-1225）
// 草案证据（fiftyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=2988 为
// count、package_search q=climate 查询口径，样本为第一页三条，非全部 HDX
// 数据集明细；样本只收 id/name/title/licenseId/numResources/datasetSource，
// 不收 creator/maintainer 个人标识与 notes 联系方式；许可逐件不同未核，商用不假设。
import {
  verifyHdxDatasetsCatalogDraft,
  type HdxDatasetsCatalogDraft,
} from './hdx-datasets-catalog-draft';
export type HdxDatasetsCatalogCard = Omit<HdxDatasetsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const HDX_DATASETS_TOTAL = 2988;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateHdxDatasetsCatalogCard(v: unknown): HdxDatasetsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hdx-datasets card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hdx-datasets card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HdxDatasetsCatalogDraft;
  const r = verifyHdxDatasetsCatalogDraft(draft);
  if (!r.ok) throw new Error(`hdx-datasets card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'package_search q=climate rows=3') {
    throw new Error('hdx-datasets query scope mismatch');
  }
  if (draft.totalResults !== HDX_DATASETS_TOTAL) {
    throw new Error('hdx-datasets totalResults must be 2988');
  }
  for (const e of draft.entries) {
    if (!UUID_RE.test(e.id) || !e.name || !e.title || !e.licenseId
      || !Number.isInteger(e.numResources) || e.numResources < 0
      || !e.datasetSource
      || 'creator' in e || 'maintainer' in e || 'notes' in e) {
      throw new Error('hdx-datasets entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hdx-datasets fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HdxDatasetsCatalogDraft };
