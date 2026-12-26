// 意义引擎第一百七十七门 data.gov.sg 新加坡气温正式目录卡
// (CMD254·liudi-real-s1m34-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给
// 总数字段 totalResults=null 不垫数，本次实查 18 站、
// 样本前三非全部明细；样本只收 stationId/stationName/
// value，不收经纬度/deviceId 明细；许可 unchecked、
// 商用不假设。
import {
  verifyDatagovsgAirTemperatureCatalogDraft,
  type DatagovsgAirTemperatureCatalogDraft,
} from './datagovsg-air-temperature-catalog-draft';
export type DatagovsgAirTemperatureCatalogCard = Omit<DatagovsgAirTemperatureCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_STATIONS = ['S109', 'S106', 'S117'];
export function validateDatagovsgAirTemperatureCatalogCard(v: unknown): DatagovsgAirTemperatureCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('datagovsg-air-temperature card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('datagovsg-air-temperature card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DatagovsgAirTemperatureCatalogDraft;
  const r = verifyDatagovsgAirTemperatureCatalogDraft(draft);
  if (!r.ok) throw new Error(`datagovsg-air-temperature card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('datagovsg-air-temperature totalResults must stay null (interface gives no total field)');
  }
  const stations = draft.entries.map((e) => e.stationId);
  if (JSON.stringify(stations) !== JSON.stringify(EXPECTED_STATIONS)) {
    throw new Error('datagovsg-air-temperature entry stations incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['location', 'deviceId', 'latitude', 'longitude']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`datagovsg-air-temperature entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('datagovsg-air-temperature fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DatagovsgAirTemperatureCatalogDraft };
