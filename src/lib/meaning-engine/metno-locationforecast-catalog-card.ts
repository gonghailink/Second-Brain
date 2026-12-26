// 意义引擎第四十五门 MET Norway Locationforecast 正式目录卡（CMD254·liudi-real-s2ax-1225）
// 草案证据（fortyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=84 为
// lat=59.91/lon=10.75（Oslo）单点预报 timeseries 清单口径，非全部地点/全部气象数据；
// 样本为预报快照非实测；许可未核，商用不假设。
import {
  verifyMetnoLocationforecastCatalogDraft,
  type MetnoLocationforecastCatalogDraft,
} from './metno-locationforecast-catalog-draft';
export type MetnoLocationforecastCatalogCard = Omit<MetnoLocationforecastCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateMetnoLocationforecastCatalogCard(v: unknown): MetnoLocationforecastCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('metno-locationforecast card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('metno-locationforecast card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MetnoLocationforecastCatalogDraft;
  const r = verifyMetnoLocationforecastCatalogDraft(draft);
  if (!r.ok) throw new Error(`metno-locationforecast card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'locationforecast/2.0/compact lat=59.91 lon=10.75') {
    throw new Error('metno-locationforecast query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.time || !Number.isFinite(e.airTemperature)
      || !(e.windSpeed >= 0) || e.relativeHumidity < 0 || e.relativeHumidity > 100
      || !e.symbolCode) {
      throw new Error('metno-locationforecast entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('metno-locationforecast fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MetnoLocationforecastCatalogDraft };
