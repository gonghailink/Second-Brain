// 意义引擎第一百八十四门 OSRM 驾车路由正式目录卡
// (CMD254·liudi-real-s2m45-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 样本为柏林三点路由 waypoints 三条、非全球
// 路网全集；样本只收 name/lng/lat，不收 hint/
// geometry/legs 明细；许可 unchecked、商用不假设。
import {
  verifyOsrmRouteDrivingCatalogDraft,
  type OsrmRouteDrivingCatalogDraft,
} from './osrm-route-driving-catalog-draft';
export type OsrmRouteDrivingCatalogCard = Omit<OsrmRouteDrivingCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['Friedrichstraße', 'Torstraße', 'Platz der Vereinten Nationen'];
export function validateOsrmRouteDrivingCatalogCard(v: unknown): OsrmRouteDrivingCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('osrm-route-driving card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('osrm-route-driving card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OsrmRouteDrivingCatalogDraft;
  const r = verifyOsrmRouteDrivingCatalogDraft(draft);
  if (!r.ok) throw new Error(`osrm-route-driving card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('osrm-route-driving totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('osrm-route-driving entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['hint', 'geometry', 'legs', 'location']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`osrm-route-driving entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('osrm-route-driving fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OsrmRouteDrivingCatalogDraft };
