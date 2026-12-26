// 意义引擎第一百二十门 Zippopotam 邮编目录正式目录卡（CMD254·liudi-real-s2i2-1225）
// 草案证据（hundredtwentieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=104 为 places 数组
// 长度、us/ca/los angeles 口径，样本为前三条，非全部邮编明细；样本只收
// postCode/placeName/state/stateAbbreviation/country/countryAbbreviation，
// 不收精确经纬度；许可 unchecked、商用不假设。
import {
  verifyZippopotamPostalCatalogDraft,
  type ZippopotamPostalCatalogDraft,
} from './zippopotam-postal-catalog-draft';
export type ZippopotamPostalCatalogCard = Omit<ZippopotamPostalCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateZippopotamPostalCatalogCard(v: unknown): ZippopotamPostalCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('zippopotam-postal card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('zippopotam-postal card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ZippopotamPostalCatalogDraft;
  const r = verifyZippopotamPostalCatalogDraft(draft);
  if (!r.ok) throw new Error(`zippopotam-postal card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'us/ca/los angeles') {
    throw new Error('zippopotam-postal query scope mismatch');
  }
  if (draft.totalResults !== 104) {
    throw new Error('zippopotam-postal totalResults must be 104 (places array length, us/ca/los angeles scope)');
  }
  const codes = draft.entries.map((e) => e.postCode);
  if (JSON.stringify(codes) !== JSON.stringify(['90001', '90002', '90003'])) {
    throw new Error('zippopotam-postal entry postCodes incomplete');
  }
  for (const e of draft.entries) {
    if (!e.postCode || e.placeName !== 'Los Angeles' || e.state !== 'California'
        || e.stateAbbreviation !== 'CA' || e.country !== 'United States'
        || e.countryAbbreviation !== 'US') {
      throw new Error('zippopotam-postal entry identity incomplete');
    }
    for (const banned of ['latitude', 'longitude']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`zippopotam-postal entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('zippopotam-postal fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ZippopotamPostalCatalogDraft };
