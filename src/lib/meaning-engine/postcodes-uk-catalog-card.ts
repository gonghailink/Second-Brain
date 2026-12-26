// 意义引擎第一百四十二门 Postcodes.io 英国邮编正式目录卡
// (CMD254·liudi-real-s6k6-1225)
// 草案证据（hundredfortytwo-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口未给总数 totalResults=null 不垫数，
// 样本前三条非全部邮编明细；样本只收 postcode/country/region/
// adminDistrict/outcode/incode，不收经纬度/坐标/选区明细；
// 许可 unchecked、商用不假设。
import {
  verifyPostcodesCatalogDraft,
  type PostcodesCatalogDraft,
} from './postcodes-uk-catalog-draft';
export type PostcodesUkCatalogCard = Omit<PostcodesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_POSTCODES = ['SW1A 0AA', 'SW1A 0PW', 'SW1A 0RS'];
export function validatePostcodesUkCatalogCard(v: unknown): PostcodesUkCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('postcodes-uk card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('postcodes-uk card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PostcodesCatalogDraft;
  const r = verifyPostcodesCatalogDraft(draft);
  if (!r.ok) throw new Error(`postcodes-uk card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=SW1A') throw new Error('postcodes-uk query scope mismatch');
  if (draft.totalResults !== null) {
    throw new Error('postcodes-uk totalResults must stay null (interface gives no total)');
  }
  const codes = draft.entries.map((e) => e.postcode);
  if (JSON.stringify(codes) !== JSON.stringify(EXPECTED_POSTCODES)) {
    throw new Error('postcodes-uk entry postcodes incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['latitude', 'longitude', 'eastings', 'northings', 'parliamentary_constituency']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`postcodes-uk entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('postcodes-uk fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PostcodesCatalogDraft };
