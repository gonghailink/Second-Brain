// 意义引擎第一百八十门 GeoNet 新西兰地震正式目录卡
// (CMD254·liudi-real-s1m38-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查 features 100 条，样本前三非全部
// 明细；样本只收 publicID/time/magnitude/mmi/
// locality，不收 geometry/depth/quality 明细；
// 许可 unchecked、商用不假设。
import {
  verifyGeonetQuakesCatalogDraft,
  type GeonetQuakesCatalogDraft,
} from './geonet-quakes-catalog-draft';
export type GeonetQuakesCatalogCard = Omit<GeonetQuakesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['2026p966368', '2026p957734', '2026p946277'];
export function validateGeonetQuakesCatalogCard(v: unknown): GeonetQuakesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('geonet-quakes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('geonet-quakes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GeonetQuakesCatalogDraft;
  const r = verifyGeonetQuakesCatalogDraft(draft);
  if (!r.ok) throw new Error(`geonet-quakes card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('geonet-quakes totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.publicID);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('geonet-quakes entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['geometry', 'depth', 'quality', 'coordinates']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`geonet-quakes entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('geonet-quakes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GeonetQuakesCatalogDraft };
