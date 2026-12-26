// 意义引擎第六十门 DBnomics 经济数据集搜索正式目录卡（CMD254·liudi-real-s1bs-1225）
// 草案证据（sixtieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=329 为
// results.num_found、search q=climate 查询口径，样本为第一页三条，非全部
// DBnomics 数据集明细；样本只收 code/name/providerCode/providerName/
// nbSeries/nbMatchingSeries，不收 description 长文；许可未核，商用不假设。
import {
  verifyDbnomicsDatasetsCatalogDraft,
  type DbnomicsDatasetsCatalogDraft,
} from './dbnomics-datasets-catalog-draft';
export type DbnomicsDatasetsCatalogCard = Omit<DbnomicsDatasetsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DBNOMICS_DATASETS_TOTAL = 329;
export function validateDbnomicsDatasetsCatalogCard(v: unknown): DbnomicsDatasetsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('dbnomics-datasets card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('dbnomics-datasets card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DbnomicsDatasetsCatalogDraft;
  const r = verifyDbnomicsDatasetsCatalogDraft(draft);
  if (!r.ok) throw new Error(`dbnomics-datasets card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search q=climate limit=3 offset=0') {
    throw new Error('dbnomics-datasets query scope mismatch');
  }
  if (draft.totalResults !== DBNOMICS_DATASETS_TOTAL) {
    throw new Error('dbnomics-datasets totalResults must be 329');
  }
  for (const e of draft.entries) {
    if (!/^[A-Za-z0-9_@.\-]+$/.test(e.code)
      || !e.name
      || !/^[A-Za-z0-9_@.\-]+$/.test(e.providerCode)
      || !e.providerName
      || !Number.isInteger(e.nbSeries) || e.nbSeries < 0
      || !Number.isInteger(e.nbMatchingSeries) || e.nbMatchingSeries < 0
      || 'description' in e) {
      throw new Error('dbnomics-datasets entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('dbnomics-datasets fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DbnomicsDatasetsCatalogDraft };
