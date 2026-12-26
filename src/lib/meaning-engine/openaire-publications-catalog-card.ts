// 意义引擎第八十七门 OpenAIRE 出版物检索正式目录卡（CMD254·liudi-real-s3c9-1225）
// 草案证据（eightyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=634271 为
// response.header.total title=climate 查询口径，样本为第一页三条，非全部
// OpenAIRE 出版物明细；样本只收 objIdentifier/title/dateOfAcceptance/
// bestAccessRight，不收作者/摘要/全文链接；许可未核，商用不假设。
import {
  verifyOpenairePublicationsCatalogDraft,
  type OpenairePublicationsCatalogDraft,
} from './openaire-publications-catalog-draft';
export type OpenaireCatalogCard = Omit<OpenairePublicationsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const OPENAIRE_TOTAL = 634271;
const OBJID_RE = /^[0-9a-f]{12}::[0-9a-f]{32}$/;
export function validateOpenaireCatalogCard(v: unknown): OpenaireCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openaire card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openaire card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenairePublicationsCatalogDraft;
  const r = verifyOpenairePublicationsCatalogDraft(draft);
  if (!r.ok) throw new Error(`openaire card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'title=climate&size=3&format=json') {
    throw new Error('openaire query scope mismatch');
  }
  if (draft.totalResults !== OPENAIRE_TOTAL) {
    throw new Error('openaire totalResults must be 634271');
  }
  for (const e of draft.entries) {
    if (!OBJID_RE.test(e.objIdentifier)
      || !e.title || !e.bestAccessRight
      || Number.isNaN(Date.parse(e.dateOfAcceptance))
      || 'creators' in e || 'authors' in e || 'description' in e || 'fulltext' in e) {
      throw new Error('openaire entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openaire fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenairePublicationsCatalogDraft };
