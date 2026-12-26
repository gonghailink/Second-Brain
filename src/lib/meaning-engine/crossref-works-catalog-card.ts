// 意义引擎第一百三十八门 Crossref 学术作品元数据正式目录卡
// (CMD254·liudi-real-s1k4-1225)
// 草案证据（hundredthirtyeight-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。totalResults=190313637 保留接口给数，为
// message.total-results 作品列表口径（接口明示、非垫数），样本前三条
// 非全部作品明细；样本只收 doi/title/publisher/type/publishedYear/
// containerTitle，不收 abstract/author 明细；许可 unchecked、商用不假设。
import {
  verifyCrossrefCatalogDraft,
  type CrossrefCatalogDraft,
} from './crossref-works-catalog-draft';
export type CrossrefWorksCatalogCard = Omit<CrossrefCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CROSSREF_WORKS_TOTAL_RESULTS = 190313637;
const EXPECTED_DOIS = [
  '10.15760/etd.6294',
  '10.21125/iceri.2016.0535',
  '10.1128/jcm.12.1.60-62.1980',
];
export function validateCrossrefWorksCatalogCard(v: unknown): CrossrefWorksCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('crossref-works card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('crossref-works card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CrossrefCatalogDraft;
  const r = verifyCrossrefCatalogDraft(draft);
  if (!r.ok) throw new Error(`crossref-works card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'rows=3&select=DOI,title,publisher,type,published,container-title') {
    throw new Error('crossref-works query scope mismatch');
  }
  if (draft.totalResults !== CROSSREF_WORKS_TOTAL_RESULTS) {
    throw new Error('crossref-works totalResults must keep interface-given total');
  }
  if (!draft.totalResultsScope.includes('message.total-results')) {
    throw new Error('crossref-works totalResultsScope must label interface scope');
  }
  const dois = draft.entries.map((e) => e.doi);
  if (JSON.stringify(dois) !== JSON.stringify(EXPECTED_DOIS)) {
    throw new Error('crossref-works entry DOIs incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['abstract', 'author', 'authors', 'reference', 'link']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`crossref-works entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('crossref-works fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CrossrefCatalogDraft };
