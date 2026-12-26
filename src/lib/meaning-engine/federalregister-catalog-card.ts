// 意义引擎第十四门 Federal Register 正式目录卡（CMD254·liudi-real-s6v-1225）
// 草案证据（fourteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。count=10000 疑似检索窗口上限，
// totalResults=null 不冒充全库总数；许可未核，商用不假设。
import {
  verifyFederalRegisterCatalogDraft,
  type FederalRegisterCatalogDraft,
} from './federalregister-catalog-draft';
export type FederalRegisterCatalogCard = Omit<FederalRegisterCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateFederalRegisterCatalogCard(v: unknown): FederalRegisterCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('federalregister card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('federalregister card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/文号唯一/类型枚举/日期降序/totalResults=null口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FederalRegisterCatalogDraft;
  const r = verifyFederalRegisterCatalogDraft(draft);
  if (!r.ok) throw new Error(`federalregister card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（标题/机构/引用），htmlUrl 日期段与 publicationDate 对版，
  // 抓取时刻合法，总数恒 null 不垫数。
  for (const e of draft.entries) {
    if (!e.title || !e.agencyName || !e.agencySlug || !e.citation) {
      throw new Error('federalregister entry identity incomplete');
    }
    const datePath = e.publicationDate.replaceAll('-', '/');
    if (!e.htmlUrl.includes(`/documents/${datePath}/${e.documentNumber}/`)) {
      throw new Error('federalregister htmlUrl date/docnum mismatch');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('federalregister totalResults must stay null (count=10000 capped)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('federalregister fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FederalRegisterCatalogDraft };
