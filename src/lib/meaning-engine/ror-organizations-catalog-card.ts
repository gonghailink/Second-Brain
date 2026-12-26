// 意义引擎第五十六门 ROR 研究机构注册正式目录卡（CMD254·liudi-real-s6bo-1225）
// 草案证据（fiftysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=602 为
// number_of_results、country_code="GB" AND types="education" 查询口径，
// 样本为第一页前三条，非全部 ROR 机构明细；样本只收
// id/name/status/types/countryCode/established，不收地址坐标与外部标识；
// 许可未核，商用不假设。
import {
  verifyRorOrganizationsCatalogDraft,
  type RorOrganizationsCatalogDraft,
} from './ror-organizations-catalog-draft';
export type RorOrganizationsCatalogCard = Omit<RorOrganizationsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ROR_ORGANIZATIONS_TOTAL = 602;
export function validateRorOrganizationsCatalogCard(v: unknown): RorOrganizationsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ror-organizations card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ror-organizations card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as RorOrganizationsCatalogDraft;
  const r = verifyRorOrganizationsCatalogDraft(draft);
  if (!r.ok) throw new Error(`ror-organizations card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'organizations query.advanced locations.geonames_details.country_code:"GB" AND types:"education" page=1') {
    throw new Error('ror-organizations query scope mismatch');
  }
  if (draft.totalResults !== ROR_ORGANIZATIONS_TOTAL) {
    throw new Error('ror-organizations totalResults must be 602');
  }
  for (const e of draft.entries) {
    if (!/^https:\/\/ror\.org\/0[0-9a-z]{8}$/.test(e.id) || !e.name
      || !e.status || !e.types.includes('education')
      || !/^[A-Z]{2}$/.test(e.countryCode)
      || (e.established !== null && (!Number.isInteger(e.established) || e.established <= 0))
      || 'address' in e || 'coordinates' in e || 'externalIds' in e) {
      throw new Error('ror-organizations entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ror-organizations fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { RorOrganizationsCatalogDraft };
