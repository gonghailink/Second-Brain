// 意义引擎第一百一十六门 Open-Meteo 地理编码正式目录卡（CMD254·liudi-real-s2h7-1225）
// 草案证据（hundredsixteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数，totalResults=null
// 诚实不垫数，样本为 name=Berlin&count=3 返回三条，非全部匹配明细；
// 样本只收 id/name/country/featureCode/timezone/population，
// 不收精确坐标/postcodes/admin 层级；许可未核（unchecked）、商用不假设。
import {
  verifyOpenMeteoGeocodingCatalogDraft,
  type OpenMeteoGeocodingCatalogDraft,
} from './openmeteo-geocoding-catalog-draft';
export type OpenMeteoGeocodingCatalogCard = Omit<OpenMeteoGeocodingCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenMeteoGeocodingCatalogCard(v: unknown): OpenMeteoGeocodingCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openmeteo-geocoding card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openmeteo-geocoding card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenMeteoGeocodingCatalogDraft;
  const r = verifyOpenMeteoGeocodingCatalogDraft(draft);
  if (!r.ok) throw new Error(`openmeteo-geocoding card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'name=Berlin&count=3') {
    throw new Error('openmeteo-geocoding query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('openmeteo-geocoding totalResults must be null (no total field, not padded)');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.country || !e.featureCode || !e.timezone) {
      throw new Error('openmeteo-geocoding entry identity incomplete');
    }
    for (const k of ['latitude', 'longitude', 'postcodes', 'admin1', 'admin2', 'admin3', 'admin4']) {
      if (k in (e as unknown as Record<string, unknown>)) {
        throw new Error(`openmeteo-geocoding entry must not carry ${k}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openmeteo-geocoding fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenMeteoGeocodingCatalogDraft };
