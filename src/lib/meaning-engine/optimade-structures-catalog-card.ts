// 意义引擎第二百一十五门 Materials Project OPTIMADE 晶体结构目录正式目录卡
// (CMD254·liudi-real-s6k93-1225)
// 草案证据原样升级 status，三 pending 不变。
// meta.data_available=154387 为接口给的结构总数口径，
// page_limit=3 是查询量，样本前三非全部明细；
// 样本只收 structureId/formulaReduced/nelements/elements，
// 不收 lattice_vectors/cartesian_site_positions/species 明细；
// 许可 unchecked、商用不假设。
import {
  verifyOptimadeStructuresCatalogDraft,
  type OptimadeStructuresCatalogDraft,
} from './optimade-structures-catalog-draft';
export type OptimadeStructuresCatalogCard = Omit<OptimadeStructuresCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['mp-35712', 'mp-1103592', 'mp-2217981'];
export function validateOptimadeStructuresCatalogCard(v: unknown): OptimadeStructuresCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('optimade-structures card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('optimade-structures card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OptimadeStructuresCatalogDraft;
  const r = verifyOptimadeStructuresCatalogDraft(draft);
  if (!r.ok) throw new Error(`optimade-structures card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 154387) {
    throw new Error('optimade-structures totalResults must stay 154387 (meta.data_available interface structure total caliber, page_limit=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.structureId);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('optimade-structures entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('lattice_vectors' in rec || 'cartesian_site_positions' in rec || 'species' in rec) {
      throw new Error('optimade-structures entry must not carry lattice_vectors/cartesian_site_positions/species detail field');
    }
    if (!e.structureId || !e.formulaReduced || !e.nelements || !Array.isArray(e.elements) || e.elements.length !== e.nelements) {
      throw new Error('optimade-structures entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('optimade-structures fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OptimadeStructuresCatalogDraft };
