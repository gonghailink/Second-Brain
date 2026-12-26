// 意义引擎第一百一十九门 Sunrise-Sunset 太阳事件时刻正式目录卡（CMD254·liudi-real-s3h6-1225）
// 草案证据（hundrednineteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数 totalResults=null
// 诚实不垫数，样本为 London 单点 2026-12-25 同一响应 sunrise/solar_noon/sunset
// 三事件，非全部地点/日期明细；样本只收 event/time/dayLengthSeconds/status/tzid，
// 不收 twilight 明细；许可 unchecked、商用不假设。
import {
  verifySunriseSunsetCatalogDraft,
  type SunriseSunsetCatalogDraft,
} from './sunrisesunset-solar-catalog-draft';
export type SunriseSunsetCatalogCard = Omit<SunriseSunsetCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateSunriseSunsetCatalogCard(v: unknown): SunriseSunsetCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('sunrisesunset-solar card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('sunrisesunset-solar card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SunriseSunsetCatalogDraft;
  const r = verifySunriseSunsetCatalogDraft(draft);
  if (!r.ok) throw new Error(`sunrisesunset-solar card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'lat=51.5074&lng=-0.1278&date=2026-12-25') {
    throw new Error('sunrisesunset-solar query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('sunrisesunset-solar totalResults must be null (no total given, not padded)');
  }
  const events = draft.entries.map((e) => e.event);
  if (JSON.stringify(events) !== JSON.stringify(['sunrise', 'solar_noon', 'sunset'])) {
    throw new Error('sunrisesunset-solar entry events incomplete');
  }
  for (const e of draft.entries) {
    if (!e.event || !e.time || e.status !== 'OK' || !e.tzid) {
      throw new Error('sunrisesunset-solar entry identity incomplete');
    }
    for (const banned of ['civil_twilight_begin', 'nautical_twilight_begin', 'astronomical_twilight_begin', 'twilight']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`sunrisesunset-solar entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('sunrisesunset-solar fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SunriseSunsetCatalogDraft };
