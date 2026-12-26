// 意义引擎第五十八门 INSPIRE-HEP 高能物理文献正式目录卡（CMD254·liudi-real-s2bn-1225）
// 草案证据（fiftyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=118 为
// hits.total、q=title:climate 查询口径，样本为第一页三条，非全部 INSPIRE
// 文献明细；样本只收 id/controlNumber/title/year/documentType/doi，不收作者；
// 许可未核，商用不假设。
import {
  verifyInspireLiteratureCatalogDraft,
  type InspireLiteratureCatalogDraft,
} from './inspire-literature-catalog-draft';
export type InspireLiteratureCatalogCard = Omit<InspireLiteratureCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const INSPIRE_LITERATURE_TOTAL = 118;
export function validateInspireLiteratureCatalogCard(v: unknown): InspireLiteratureCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('inspire-literature card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('inspire-literature card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as InspireLiteratureCatalogDraft;
  const r = verifyInspireLiteratureCatalogDraft(draft);
  if (!r.ok) throw new Error(`inspire-literature card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'literature q=title:climate size=3') {
    throw new Error('inspire-literature query scope mismatch');
  }
  if (draft.totalResults !== INSPIRE_LITERATURE_TOTAL) {
    throw new Error('inspire-literature totalResults must be 118');
  }
  for (const e of draft.entries) {
    if (!/^[0-9]+$/.test(e.id)
      || !Number.isInteger(e.controlNumber) || e.controlNumber <= 0
      || !e.title
      || !Number.isInteger(e.year) || e.year <= 0 || !e.documentType
      || !e.doi.startsWith('10.')
      || 'author' in e || 'authors' in e) {
      throw new Error('inspire-literature entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('inspire-literature fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { InspireLiteratureCatalogDraft };
