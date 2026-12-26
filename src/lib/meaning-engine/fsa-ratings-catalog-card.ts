// 意义引擎第四十门 UK FSA 食品卫生评级正式目录卡（CMD254·liudi-real-s3av-1225）
// 草案证据（fortieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=140511 为
// businessTypeId=1（Restaurant/Cafe/Canteen）查询口径，非全部食品经营场所；
// 地址/邮箱/电话/邮编不入卡；许可未核，商用不假设。
import {
  verifyFsaRatingsCatalogDraft,
  type FsaRatingsCatalogDraft,
} from './fsa-ratings-catalog-draft';
export type FsaRatingsCatalogCard = Omit<FsaRatingsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateFsaRatingsCatalogCard(v: unknown): FsaRatingsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('fsa-ratings card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('fsa-ratings card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FsaRatingsCatalogDraft;
  const r = verifyFsaRatingsCatalogDraft(draft);
  if (!r.ok) throw new Error(`fsa-ratings card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Establishments pageSize=3 businessTypeId=1') {
    throw new Error('fsa-ratings query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.fhrsId) || e.fhrsId <= 0 || !e.businessName
      || e.businessType !== 'Restaurant/Cafe/Canteen' || !e.ratingValue
      || !e.ratingDate || !e.localAuthorityName || e.schemeType !== 'FHRS') {
      throw new Error('fsa-ratings entry identity incomplete');
    }
    if (JSON.stringify(e).includes('@')) {
      throw new Error('fsa-ratings entry must not carry contact PII');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('fsa-ratings fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FsaRatingsCatalogDraft };
