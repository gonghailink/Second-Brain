// 意义引擎第二十门 NOAA CO-OPS 潮汐站正式目录卡（CMD254·liudi-real-s1aa-1225）
// 草案证据（twentieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=302 为
// stations type=waterlevels 水位站类型口径，非全部 CO-OPS 站型；
// 许可未核，商用不假设。
import {
  verifyNoaaTidesCatalogDraft,
  type NoaaTidesCatalogDraft,
} from './noaa-tides-catalog-draft';
export type NoaaTidesCatalogCard = Omit<NoaaTidesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNoaaTidesCatalogCard(v: unknown): NoaaTidesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('noaa card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('noaa card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/stationId 唯一/坐标范围/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NoaaTidesCatalogDraft;
  const r = verifyNoaaTidesCatalogDraft(draft);
  if (!r.ok) throw new Error(`noaa card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（站号/站名/州/坐标/潮汐标志），查询口径钉死，
  // 水位站样本全 tidal=true，抓取时刻合法，总数不缩水不垫数。
  if (draft.query !== 'type=waterlevels&units=english') {
    throw new Error('noaa query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.stationId || !e.name || !e.state || typeof e.tidal !== 'boolean') {
      throw new Error('noaa entry identity incomplete');
    }
    if (e.tidal !== true) {
      throw new Error('noaa entry not tidal waterlevel station');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('noaa totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('noaa fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NoaaTidesCatalogDraft };
