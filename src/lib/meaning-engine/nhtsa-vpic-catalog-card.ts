// 意义引擎第二十六门 NHTSA vPIC 正式目录卡（CMD254·liudi-real-s2ad-1225）
// 草案证据（twentysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=195 为
// Vehicle Type: car 乘用车品牌口径，非全部车辆品牌/车型；许可未核，商用不假设。
import {
  verifyNhtsaVpicCatalogDraft,
  type NhtsaVpicCatalogDraft,
} from './nhtsa-vpic-catalog-draft';
export type NhtsaVpicCatalogCard = Omit<NhtsaVpicCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNhtsaVpicCatalogCard(v: unknown): NhtsaVpicCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nhtsa-vpic card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nhtsa-vpic card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/车型口径/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NhtsaVpicCatalogDraft;
  const r = verifyNhtsaVpicCatalogDraft(draft);
  if (!r.ok) throw new Error(`nhtsa-vpic card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（makeId/makeName/车型），查询口径钉死，
  // 样本全 Passenger Car，抓取时刻合法，总数不缩水。
  if (draft.query !== 'GetMakesForVehicleType/car') {
    throw new Error('nhtsa-vpic query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.makeId || !e.makeName || !e.vehicleTypeName) {
      throw new Error('nhtsa-vpic entry identity incomplete');
    }
    if (e.vehicleTypeId !== 2 || e.vehicleTypeName !== 'Passenger Car') {
      throw new Error('nhtsa-vpic entry vehicle type not query-scoped');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('nhtsa-vpic totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nhtsa-vpic fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NhtsaVpicCatalogDraft };
