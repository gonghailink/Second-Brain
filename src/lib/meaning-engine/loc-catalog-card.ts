// 意义引擎第十五门 Library of Congress 正式目录卡（CMD254·liudi-real-s2v-1225）
// 草案证据（fifteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=108051 为该查询
// pagination.total 命中总数，非全馆藏；许可未核，商用不假设。
import {
  verifyLocCatalogDraft,
  type LocCatalogDraft,
} from './loc-catalog-draft';
export type LocCatalogCard = Omit<LocCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateLocCatalogCard(v: unknown): LocCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('loc card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('loc card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/id唯一/totalResults口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as LocCatalogDraft;
  const r = verifyLocCatalogDraft(draft);
  if (!r.ok) throw new Error(`loc card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（标题/url/格式），id 与 url 同馆藏域
  // （loc.gov/copyright.gov），抓取时刻合法，总数口径不缩水不冒充全馆藏。
  for (const e of draft.entries) {
    if (!e.title || !e.url || e.originalFormat.length === 0) {
      throw new Error('loc entry identity incomplete');
    }
    if (!/(loc\.gov|copyright\.gov)/.test(e.id) || !/(loc\.gov|copyright\.gov)/.test(e.url)) {
      throw new Error('loc entry id/url domain mismatch');
    }
    if (e.date !== null && !/^\d{4}/.test(e.date)) {
      throw new Error('loc entry date invalid');
    }
  }
  if (draft.totalResults !== 108051 || !draft.totalResultsScope.includes('not whole LOC collection')) {
    throw new Error('loc totalResults scope must stay query-scoped 108051');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('loc fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { LocCatalogDraft };
