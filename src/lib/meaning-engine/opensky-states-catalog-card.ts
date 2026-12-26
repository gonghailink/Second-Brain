// 意义引擎第一百二十四门 OpenSky 航空器状态正式目录卡（CMD254·liudi-real-s6i8-1225）
// 草案证据（hundredtwentyfour-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=4 为 states 数组
// 长度、瑞士空域 bbox 口径，样本前三条非全部航空器明细；样本只收
// icao24/callsign/originCountry/onGround/velocity，不收精确经纬度/高度；
// 许可 unchecked、商用不假设。
import {
  verifyOpenskyStatesCatalogDraft,
  type OpenskyStatesCatalogDraft,
} from './opensky-states-catalog-draft';
export type OpenskyStatesCatalogCard = Omit<OpenskyStatesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenskyStatesCatalogCard(v: unknown): OpenskyStatesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('opensky-states card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('opensky-states card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenskyStatesCatalogDraft;
  const r = verifyOpenskyStatesCatalogDraft(draft);
  if (!r.ok) throw new Error(`opensky-states card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'states/all Switzerland bbox lamin=45.8389 lomin=5.9962 lamax=47.8229 lomax=10.5226') {
    throw new Error('opensky-states query scope mismatch');
  }
  if (draft.totalResults !== 4) {
    throw new Error('opensky-states totalResults mismatch');
  }
  const ids = draft.entries.map((e) => e.icao24);
  if (JSON.stringify(ids) !== JSON.stringify(['4b1804', '4b180c', '4b5e2e'])) {
    throw new Error('opensky-states entry ids incomplete');
  }
  for (const e of draft.entries) {
    if (!e.callsign || !e.originCountry) {
      throw new Error('opensky-states entry identity incomplete');
    }
    for (const banned of ['latitude', 'longitude', 'baroAltitude']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`opensky-states entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('opensky-states fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenskyStatesCatalogDraft };
