// 意义引擎第三十五门 OpenStreetMap Nominatim 正式目录卡（CMD254·liudi-real-s1aq-1225）
// 草案证据（thirtyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。limit=3 截断、响应不回
// 匹配总数，totalResults=null 不垫数，非全部 OSM 地点/全部 Paris 匹配；
// 许可未核（样本 licence 字段仅源内 ODbL 字样），商用不假设。
import {
  verifyNominatimCatalogDraft,
  type NominatimCatalogDraft,
} from './nominatim-catalog-draft';
export type NominatimCatalogCard = Omit<NominatimCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNominatimCatalogCard(v: unknown): NominatimCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nominatim card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nominatim card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NominatimCatalogDraft;
  const r = verifyNominatimCatalogDraft(draft);
  if (!r.ok) throw new Error(`nominatim card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search q=Paris format=jsonv2 limit=3') {
    throw new Error('nominatim query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.placeId || !e.osmType || !e.osmId || !e.name || !e.displayName) {
      throw new Error('nominatim entry identity incomplete');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('nominatim totalResults must stay null (limit=3 truncated, no total returned)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nominatim fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NominatimCatalogDraft };
