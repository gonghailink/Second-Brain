// 意义引擎第七十八门 PubMed 文献检索正式目录卡（CMD254·liudi-real-s1d2-1225）
// 草案证据原样升级 status，三 pending 不变。totalResults=396325 为
// term=climate 查询口径，样本第一页三条 PMID，非全部文献明细；
// 样本只收 pmid，标题/作者不在载荷内不垫数；许可未核，商用不假设。
import { verifyPubmedEsearchCatalogDraft, type PubmedEsearchCatalogDraft } from './pubmed-esearch-catalog-draft';
export type PubmedEsearchCatalogCard = Omit<PubmedEsearchCatalogDraft, 'status'> & { status: 'catalog-registered-not-sent' };
export const PUBMED_ESEARCH_TOTAL = 396325;
export function validatePubmedEsearchCatalogCard(v: unknown): PubmedEsearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('pubmed-esearch card not object');
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') throw new Error('pubmed-esearch card status invalid');
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PubmedEsearchCatalogDraft;
  const r = verifyPubmedEsearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`pubmed-esearch card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'db=pubmed&term=climate&retmode=json&retmax=3') throw new Error('pubmed-esearch query scope mismatch');
  if (draft.totalResults !== PUBMED_ESEARCH_TOTAL) throw new Error('pubmed-esearch totalResults must be 396325');
  for (const e of draft.entries) {
    if (!/^[0-9]+$/.test(e.pmid) || 'title' in e || 'author' in e) throw new Error('pubmed-esearch entry identity incomplete');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) throw new Error('pubmed-esearch fetchedAt invalid');
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PubmedEsearchCatalogDraft };
