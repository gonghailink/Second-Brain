// 意义引擎第五十二门 GLEIF 法人识别码 LEI 记录正式目录卡（CMD254·liudi-real-s2bf-1225）
// 草案证据（fiftysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=3540294 为
// meta.pagination.total LEI 记录总数口径，样本为第一页三条，非全部 LEI 明细；
// 样本不收地址与注册号；许可未核，商用不假设。
import {
  verifyGleifCatalogDraft,
  type GleifCatalogDraft,
} from './gleif-lei-records-catalog-draft';
export type GleifCatalogCard = Omit<GleifCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const GLEIF_TOTAL = 3540294;
export function validateGleifCatalogCard(v: unknown): GleifCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('gleif card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('gleif card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GleifCatalogDraft;
  const r = verifyGleifCatalogDraft(draft);
  if (!r.ok) throw new Error(`gleif card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'lei-records page[size]=3 page[number]=1') {
    throw new Error('gleif query scope mismatch');
  }
  if (draft.totalResults !== GLEIF_TOTAL) {
    throw new Error('gleif totalResults must be 3540294');
  }
  for (const e of draft.entries) {
    if (!/^[0-9A-Z]{18}[0-9]{2}$/.test(e.lei) || !e.legalName
      || !e.legalNameLanguage || !/^[A-Z]{2}$/.test(e.jurisdiction)
      || !e.category || !e.entityStatus || !e.registrationStatus) {
      throw new Error('gleif entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('gleif fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GleifCatalogDraft };
