// 意义引擎第六十四门 Ensembl 物种清单正式目录卡（CMD254·liudi-real-s1bw-1225）
// 草案证据（sixtyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=356 为
// info/species species 数组长度、物种清单口径，样本为前三条，非全部
// 物种明细展开；样本只收 name/displayName/assembly/taxonId/division/
// release，不收 aliases/groups 长表；许可未核，商用不假设。
import {
  verifyEnsemblSpeciesCatalogDraft,
  type EnsemblSpeciesCatalogDraft,
} from './ensembl-species-catalog-draft';
export type EnsemblSpeciesCatalogCard = Omit<EnsemblSpeciesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ENSEMBL_SPECIES_TOTAL = 356;
export function validateEnsemblSpeciesCatalogCard(v: unknown): EnsemblSpeciesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ensembl-species card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ensembl-species card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EnsemblSpeciesCatalogDraft;
  const r = verifyEnsemblSpeciesCatalogDraft(draft);
  if (!r.ok) throw new Error(`ensembl-species card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'info/species') {
    throw new Error('ensembl-species query scope mismatch');
  }
  if (draft.totalResults !== ENSEMBL_SPECIES_TOTAL) {
    throw new Error('ensembl-species totalResults must be 356');
  }
  for (const e of draft.entries) {
    if (!/^[a-z0-9_]+$/.test(e.name)
      || !e.displayName
      || !e.assembly
      || !/^[0-9]+$/.test(e.taxonId)
      || !e.division
      || !Number.isInteger(e.release) || e.release <= 0
      || 'aliases' in e || 'groups' in e) {
      throw new Error('ensembl-species entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ensembl-species fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EnsemblSpeciesCatalogDraft };
