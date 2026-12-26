// 意义引擎第十六门 NWS 天气警报正式目录卡（CMD254·liudi-real-s1w-1225）
// 草案证据（sixteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=6 为
// status=actual&severity=Extreme 查询在抓取时刻的 features 命中数，非全量活跃警报总数；
// 许可未核，商用不假设。
import {
  verifyNwsAlertsCatalogDraft,
  type NwsAlertsCatalogDraft,
} from './nws-alerts-catalog-draft';
export type NwsAlertsCatalogCard = Omit<NwsAlertsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNwsAlertsCatalogCard(v: unknown): NwsAlertsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nws card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nws card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/urn:oid 唯一/严重度枚举/status=Actual/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NwsAlertsCatalogDraft;
  const r = verifyNwsAlertsCatalogDraft(draft);
  if (!r.ok) throw new Error(`nws card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（事件/发布机构/区域/紧迫度/确定性/消息类型），
  // 查询口径钉死 status=actual&severity=Extreme 且样本全 Extreme，
  // 生效<过期、抓取时刻合法，总数不缩水不垫数。
  if (draft.query !== 'status=actual&severity=Extreme') {
    throw new Error('nws query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.event || !e.senderName || !e.areaDesc || !e.urgency || !e.certainty || !e.messageType) {
      throw new Error('nws entry identity incomplete');
    }
    if (e.severity !== 'Extreme') {
      throw new Error('nws entry severity not Extreme per query');
    }
    if (!(Date.parse(e.effective) < Date.parse(e.expires))) {
      throw new Error('nws entry effective/expires invalid');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('nws totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nws fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NwsAlertsCatalogDraft };
