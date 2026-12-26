// 意义引擎第二十三门 WHO GHO 全球卫生观察站正式目录卡（CMD254·liudi-real-s1ae-1225）
// 草案证据（twentythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=3099 为 @odata.count
// 英文指标口径，非全部语言/全部 WHO 数据；样本 3 条中 2 条明标 Archived
// 不冒充现行指标；许可未核，商用不假设。
import {
  verifyWhoGhoCatalogDraft,
  type WhoGhoCatalogDraft,
} from './who-gho-catalog-draft';
export type WhoGhoCatalogCard = Omit<WhoGhoCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateWhoGhoCatalogCard(v: unknown): WhoGhoCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('who-gho card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('who-gho card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/语言EN/总数口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WhoGhoCatalogDraft;
  const r = verifyWhoGhoCatalogDraft(draft);
  if (!r.ok) throw new Error(`who-gho card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（代码/名称/语言），查询口径钉死，样本全 EN，
  // 2 条 Archived 明标不冒充现行，抓取时刻合法，总数不缩水。
  if (draft.query !== "Indicator?$count=true&$top=3&$filter=Language eq 'EN'&$select=IndicatorCode,IndicatorName,Language") {
    throw new Error('who-gho query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.indicatorCode || !e.indicatorName || !e.language) {
      throw new Error('who-gho entry identity incomplete');
    }
    if (e.language !== 'EN') {
      throw new Error('who-gho entry language not query-scoped');
    }
  }
  if (draft.entries.filter((e) => e.indicatorName.startsWith('Archived')).length !== 2) {
    throw new Error('who-gho archived marking mismatch');
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('who-gho totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('who-gho fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WhoGhoCatalogDraft };
