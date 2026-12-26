// 意义引擎第二十五门 UniProt 正式目录卡（CMD254·liudi-real-s6ai-1225）
// 草案证据（twentyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=20429 为响应头
// X-Total-Results reviewed 人类条目口径，非全部 UniProtKB；样本 3 条全
// reviewed Homo sapiens(taxonId=9606)；许可未核，商用不假设。
import {
  verifyUniprotCatalogDraft,
  type UniprotCatalogDraft,
} from './uniprot-catalog-draft';
export type UniprotCatalogCard = Omit<UniprotCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateUniprotCatalogCard(v: unknown): UniprotCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('uniprot card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('uniprot card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UniprotCatalogDraft;
  const r = verifyUniprotCatalogDraft(draft);
  if (!r.ok) throw new Error(`uniprot card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'reviewed:true AND organism_id:9606 size=3') {
    throw new Error('uniprot query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.accession || !e.uniprotkbId || !e.proteinName || !e.gene) {
      throw new Error('uniprot entry identity incomplete');
    }
    if (e.taxonId !== 9606 || e.organism !== 'Homo sapiens' || !e.uniprotkbId.endsWith('_HUMAN')) {
      throw new Error('uniprot entry not query-scoped reviewed human');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('uniprot totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('uniprot fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UniprotCatalogDraft };
