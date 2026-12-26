// 意义引擎第五十门 ChEMBL 生物活性分子正式目录卡（CMD254·liudi-real-s1bg-1225）
// 草案证据（fiftieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=2921148 为
// page_meta.total_count ChEMBL 分子记录总数口径，样本为前三条，
// 非全部 ChEMBL 数据（活性/靶点/测定不在本门）；pref_name/max_phase 样本
// 为 null 如实登记不垫数；许可未核，商用不假设。
import {
  verifyChemblCatalogDraft,
  type ChemblCatalogDraft,
} from './chembl-molecule-catalog-draft';
export type ChemblCatalogCard = Omit<ChemblCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CHEMBL_TOTAL = 2921148;
export function validateChemblCatalogCard(v: unknown): ChemblCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('chembl card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('chembl card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ChemblCatalogDraft;
  const r = verifyChemblCatalogDraft(draft);
  if (!r.ok) throw new Error(`chembl card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'molecule limit=3') {
    throw new Error('chembl query scope mismatch');
  }
  if (draft.totalResults !== CHEMBL_TOTAL) {
    throw new Error('chembl totalResults must be 2921148');
  }
  for (const e of draft.entries) {
    if (!/^CHEMBL\d+$/.test(e.id) || !e.moleculeType || !e.fullMolformula
      || !e.fullMwt || !e.alogp
      || !Number.isInteger(e.heavyAtoms) || e.heavyAtoms <= 0
      || (e.prefName !== null && !e.prefName)
      || (e.maxPhase !== null && !Number.isFinite(e.maxPhase))) {
      throw new Error('chembl entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('chembl fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ChemblCatalogDraft };
