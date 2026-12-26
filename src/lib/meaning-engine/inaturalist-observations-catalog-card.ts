// 意义引擎第四十九门 iNaturalist 公民科学观测正式目录卡（CMD254·liudi-real-s2bb-1225）
// 草案证据（fortyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=27583 为
// taxon_name=Panthera leo 查询口径，样本为按 created_at 最新三条，
// 非全部 iNaturalist 观测；样本不收用户身份与精确坐标，样本 license_code
// 为 null，许可未核，商用不假设。
import {
  verifyINaturalistCatalogDraft,
  type INaturalistCatalogDraft,
} from './inaturalist-observations-catalog-draft';
export type INaturalistCatalogCard = Omit<INaturalistCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const INATURALIST_TOTAL = 27583;
export function validateINaturalistCatalogCard(v: unknown): INaturalistCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('inaturalist card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('inaturalist card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as INaturalistCatalogDraft;
  const r = verifyINaturalistCatalogDraft(draft);
  if (!r.ok) throw new Error(`inaturalist card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'observations taxon_name=Panthera leo per_page=3 order=desc order_by=created_at') {
    throw new Error('inaturalist query scope mismatch');
  }
  if (draft.totalResults !== INATURALIST_TOTAL) {
    throw new Error('inaturalist totalResults must be 27583');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.speciesGuess
      || !Number.isInteger(e.taxonId) || e.taxonId <= 0 || e.taxonName !== 'Panthera leo'
      || !/^\d{4}-\d{2}-\d{2}$/.test(e.observedOn) || !e.qualityGrade
      || !(e.placeGuess === null || typeof e.placeGuess === 'string')
      || !e.uri.startsWith('https://www.inaturalist.org/observations/')) {
      throw new Error('inaturalist entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('inaturalist fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { INaturalistCatalogDraft };
