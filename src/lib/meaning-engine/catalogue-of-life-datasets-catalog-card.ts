// 意义引擎第六十三门 Catalogue of Life 分类数据集注册表正式目录卡（CMD254·liudi-real-s3bh-1225）
// 草案证据（sixtythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=65722 为
// total、数据集注册表总数口径，样本为第一页三条，非全部数据集明细；
// 样本只收 key/title/alias/type/origin/version/size，不收 publisher
// 邮箱与地址；许可未核，商用不假设。
import {
  verifyCatalogueOfLifeDatasetsCatalogDraft,
  type CatalogueOfLifeDatasetsCatalogDraft,
} from './catalogue-of-life-datasets-catalog-draft';
export type CatalogueOfLifeDatasetsCatalogCard = Omit<CatalogueOfLifeDatasetsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CATALOGUE_OF_LIFE_DATASETS_TOTAL = 65722;
export function validateCatalogueOfLifeDatasetsCatalogCard(v: unknown): CatalogueOfLifeDatasetsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('catalogue-of-life-datasets card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('catalogue-of-life-datasets card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CatalogueOfLifeDatasetsCatalogDraft;
  const r = verifyCatalogueOfLifeDatasetsCatalogDraft(draft);
  if (!r.ok) throw new Error(`catalogue-of-life-datasets card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'dataset limit=3') {
    throw new Error('catalogue-of-life-datasets query scope mismatch');
  }
  if (draft.totalResults !== CATALOGUE_OF_LIFE_DATASETS_TOTAL) {
    throw new Error('catalogue-of-life-datasets totalResults must be 65722');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.key) || e.key <= 0
      || !e.title || !e.alias || !e.type || !e.origin || !e.version
      || !Number.isInteger(e.size) || e.size < 0
      || 'publisher' in e || 'email' in e || 'address' in e) {
      throw new Error('catalogue-of-life-datasets entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('catalogue-of-life-datasets fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CatalogueOfLifeDatasetsCatalogDraft };
