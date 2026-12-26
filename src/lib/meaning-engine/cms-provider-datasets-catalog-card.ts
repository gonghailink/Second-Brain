// 意义引擎第八十二门 CMS Provider Data 数据集目录正式目录卡（CMD254·liudi-real-s1d6-1225）
// 草案证据原样升级 status，三 pending 不变。totalResults=239 为
// metastore dataset items 数组长度 provider-data 目录口径，样本为
// 前三条，非全部数据集明细；样本只收 identifier/title/modified/
// accessLevel，不收 contactPoint 与 keyword 明细；许可未核，商用不假设。
import { verifyCmsProviderDatasetsCatalogDraft, type CmsProviderDatasetsCatalogDraft } from './cms-provider-datasets-catalog-draft';
export type CmsProviderDatasetsCatalogCard = Omit<CmsProviderDatasetsCatalogDraft, 'status'> & { status: 'catalog-registered-not-sent' };
export const CMS_PROVIDER_DATASETS_TOTAL = 239;
export function validateCmsProviderDatasetsCatalogCard(v: unknown): CmsProviderDatasetsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('cms-provider-datasets card not object');
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') throw new Error('cms-provider-datasets card status invalid');
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CmsProviderDatasetsCatalogDraft;
  const r = verifyCmsProviderDatasetsCatalogDraft(draft);
  if (!r.ok) throw new Error(`cms-provider-datasets card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'show-reference-ids=false') throw new Error('cms-provider-datasets query scope mismatch');
  if (draft.totalResults !== CMS_PROVIDER_DATASETS_TOTAL) throw new Error('cms-provider-datasets totalResults must be 239');
  for (const e of draft.entries) {
    if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(e.identifier) || !e.title || !e.accessLevel || 'contactPoint' in e || 'keyword' in e) throw new Error('cms-provider-datasets entry identity incomplete');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) throw new Error('cms-provider-datasets fetchedAt invalid');
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CmsProviderDatasetsCatalogDraft };
