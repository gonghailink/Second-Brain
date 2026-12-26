// 意义引擎第九十二门 CityBikes 全球共享单车网络正式目录卡（CMD254·liudi-real-s6e8-1225）
// 草案证据（ninetysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=753 为
// networks 数组长度全量清单口径，样本为清单前三条，非各网络站点明细；
// 样本只收 id/name/city/country/company，不收经纬度/href/gbfs_href；
// 许可未核、商用不假设。
import {
  verifyCityBikesNetworksCatalogDraft,
  type CityBikesNetworksCatalogDraft,
} from './citybikes-networks-catalog-draft';
export type CityBikesCatalogCard = Omit<CityBikesNetworksCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
export function validateCityBikesCatalogCard(v: unknown): CityBikesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('citybikes-networks card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('citybikes-networks card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CityBikesNetworksCatalogDraft;
  const r = verifyCityBikesNetworksCatalogDraft(draft);
  if (!r.ok) throw new Error(`citybikes-networks card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'networks full list') {
    throw new Error('citybikes-networks query scope mismatch');
  }
  if (draft.totalResults !== 753) {
    throw new Error('citybikes-networks totalResults must be 753 (networks array length, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.id) || !e.name || !e.city || !COUNTRY_RE.test(e.country)
      || !Array.isArray(e.company) || !e.company.every((x) => typeof x === 'string' && x.length > 0)
      || 'latitude' in e || 'longitude' in e || 'href' in e || 'gbfs_href' in e) {
      throw new Error('citybikes-networks entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('citybikes-networks fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CityBikesNetworksCatalogDraft };
