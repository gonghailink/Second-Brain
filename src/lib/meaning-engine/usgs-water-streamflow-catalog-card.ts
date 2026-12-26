// 意义引擎第一百七十四门 USGS 水文站流量正式目录卡
// (CMD254·liudi-real-s2m33-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给总数
// totalResults=null 不垫数，本次实查 3 条 timeSeries，样本
// 前三非全部明细；样本只收 siteName/siteCode/variableCode/
// latestValue/latestDateTime，不收 geoLocation/qualifiers/
// method/queryInfo；许可 unchecked、商用不假设。
import {
  verifyUsgsWaterStreamflowCatalogDraft,
  type UsgsWaterStreamflowCatalogDraft,
} from './usgs-water-streamflow-catalog-draft';
export type UsgsWaterStreamflowCatalogCard = Omit<UsgsWaterStreamflowCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_CODES = ['01645000', '01646500', '01648000'];
export function validateUsgsWaterStreamflowCatalogCard(v: unknown): UsgsWaterStreamflowCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('usgs-water-streamflow card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('usgs-water-streamflow card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UsgsWaterStreamflowCatalogDraft;
  const r = verifyUsgsWaterStreamflowCatalogDraft(draft);
  if (!r.ok) throw new Error(`usgs-water-streamflow card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('usgs-water-streamflow totalResults must stay null (no total given)');
  }
  const codes = draft.entries.map((e) => e.siteCode);
  if (JSON.stringify(codes) !== JSON.stringify(EXPECTED_CODES)) {
    throw new Error('usgs-water-streamflow entry codes incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['geoLocation', 'qualifiers', 'method', 'queryInfo']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`usgs-water-streamflow entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('usgs-water-streamflow fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UsgsWaterStreamflowCatalogDraft };
