// 意义引擎第二十二门 EPA Envirofacts TRI 设施正式目录卡（CMD254·liudi-real-s6ae-1225）
// 草案证据（twentysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应数组不回总数，totalResults=null
// 不冒充（样本 3 条仅 STATE_ABBR=CA 首窗 ROWS 0:2，非全部 TRI 设施）；
// 样本街道地址与联系人电话/邮箱一律剔除不入卡；许可未核，商用不假设。
import {
  verifyEpaTriCatalogDraft,
  type EpaTriCatalogDraft,
} from './epa-tri-catalog-draft';
export type EpaTriCatalogCard = Omit<EpaTriCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const ENTRY_KEYS = [
  'triFacilityId', 'facilityName', 'cityName', 'countyName',
  'stateAbbr', 'region', 'facClosedInd', 'epaRegistryId',
];
export function validateEpaTriCatalogCard(v: unknown): EpaTriCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('epa-tri card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('epa-tri card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/TRI与registry格式/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EpaTriCatalogDraft;
  const r = verifyEpaTriCatalogDraft(draft);
  if (!r.ok) throw new Error(`epa-tri card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：查询口径钉死，三条身份齐且全 CA/region 9（查询范围不冒充全美），
  // 条目字段恰八件（街道地址/联系人电话/邮箱不得回流进卡），抓取时刻合法。
  if (draft.query !== 'TRI_FACILITY/STATE_ABBR/CA/ROWS/0:2/JSON') {
    throw new Error('epa-tri query scope mismatch');
  }
  for (const e of draft.entries) {
    const keys = Object.keys(e).sort();
    if (keys.join(',') !== [...ENTRY_KEYS].sort().join(',')) {
      throw new Error('epa-tri entry fields not exactly eight (contact/address leak?)');
    }
    if (!e.triFacilityId || !e.facilityName || !e.cityName || !e.countyName
      || !e.stateAbbr || !e.region || !e.facClosedInd || !e.epaRegistryId) {
      throw new Error('epa-tri entry identity incomplete');
    }
    if (e.stateAbbr !== 'CA' || e.region !== '9') {
      throw new Error('epa-tri entry not query-scoped CA/region9');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('epa-tri totalResults must stay null (array returns no total)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('epa-tri fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EpaTriCatalogDraft };
