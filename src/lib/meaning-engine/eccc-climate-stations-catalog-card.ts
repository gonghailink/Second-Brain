// 意义引擎第二百一十三门 ECCC 加拿大气候站正式目录卡
// (CMD254·liudi-real-s1m82-1225)
// 草案证据原样升级 status，三 pending 不变。
// numberMatched=8424 为接口气候站总数口径，
// limit=3 是查询量，样本前三非全部明细；
// 样本只收 stationId/stationName/provinceCode/climateIdentifier，
// 不收 lat/lon/elevation/operator/date-range 明细；许可 unchecked、商用不假设。
import {
  verifyEcccClimateStationsCatalogDraft,
  type EcccClimateStationsCatalogDraft,
} from './eccc-climate-stations-catalog-draft';
export type EcccClimateStationsCatalogCard = Omit<EcccClimateStationsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [2, 3, 4];
export function validateEcccClimateStationsCatalogCard(v: unknown): EcccClimateStationsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('eccc-climate-stations card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('eccc-climate-stations card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EcccClimateStationsCatalogDraft;
  const r = verifyEcccClimateStationsCatalogDraft(draft);
  if (!r.ok) throw new Error(`eccc-climate-stations card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 8424) {
    throw new Error('eccc-climate-stations totalResults must stay 8424 (numberMatched caliber, limit=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.stationId);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('eccc-climate-stations entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('LATITUDE' in rec || 'LONGITUDE' in rec || 'ELEVATION' in rec) {
      throw new Error('eccc-climate-stations entry must not carry lat/lon/elevation detail field');
    }
    if (!e.stationId || !e.stationName || !e.provinceCode || !e.climateIdentifier) {
      throw new Error('eccc-climate-stations entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('eccc-climate-stations fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EcccClimateStationsCatalogDraft };
