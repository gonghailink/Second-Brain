// 意义引擎第四十七门 NOAA 航空天气 METAR 正式目录卡（CMD254·liudi-real-s6bc-1225）
// 草案证据（fortyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应不回总数 totalResults=null
// 不垫数，非全部 METAR 站点；观测为抓取时刻快照；许可未核，商用不假设。
import {
  verifyAwcMetarCatalogDraft,
  type AwcMetarCatalogDraft,
} from './awc-metar-catalog-draft';
export type AwcMetarCatalogCard = Omit<AwcMetarCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateAwcMetarCatalogCard(v: unknown): AwcMetarCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('awc-metar card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('awc-metar card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as AwcMetarCatalogDraft;
  const r = verifyAwcMetarCatalogDraft(draft);
  if (!r.ok) throw new Error(`awc-metar card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'metar ids=KJFK,KLAX,KORD format=json') {
    throw new Error('awc-metar query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.icaoId || !e.name || !e.reportTime || !Number.isFinite(e.temp)
      || !Number.isFinite(e.dewp) || !(e.wspd >= 0) || !e.fltCat || !e.metarType) {
      throw new Error('awc-metar entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('awc-metar fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { AwcMetarCatalogDraft };
