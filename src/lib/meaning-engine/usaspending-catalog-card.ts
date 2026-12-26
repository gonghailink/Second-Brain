// 意义引擎第十八门 USAspending 联邦支出正式目录卡（CMD254·liudi-real-s2z-1225）
// 草案证据（eighteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=null：响应不回
// 总数（page_metadata.hasNext=true），不冒充全部联邦授予；金额为合同总授予值、
// 时间窗为查询口径非合同起始；许可未核，商用不假设。
import {
  verifyUsaspendingCatalogDraft,
  type UsaspendingCatalogDraft,
} from './usaspending-catalog-draft';
export type UsaspendingCatalogCard = Omit<UsaspendingCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateUsaspendingCatalogCard(v: unknown): UsaspendingCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('usaspending card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('usaspending card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/awardId 唯一/金额降序/日期/totalResults=null），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UsaspendingCatalogDraft;
  const r = verifyUsaspendingCatalogDraft(draft);
  if (!r.ok) throw new Error(`usaspending card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：查询口径钉死，三条身份齐（awardId/受款方/授予机构/起止日），
  // 金额为正且严格降序样本，抓取时刻合法，总数恒 null 不垫数。
  if (draft.query !== 'POST filters time_period 2025-10-01..2026-12-25 award_type_codes A,B,C,D sort Award Amount desc limit 3') {
    throw new Error('usaspending query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.awardId || !e.recipientName || !e.awardingAgency || !e.startDate || !e.endDate) {
      throw new Error('usaspending entry identity incomplete');
    }
    if (!(e.awardAmount > 0)) {
      throw new Error('usaspending entry amount not positive');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('usaspending totalResults must stay null');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('usaspending fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UsaspendingCatalogDraft };
