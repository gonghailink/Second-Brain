// ChEMBL 生物活性分子真读回读校验（CMD254·liudi-real-s1bh-1225）
// 逐 id 官方 ebi.ac.uk/chembl/api/data/molecule/{id}.json 真抓 3/3
// HTTP200，id/prefName/moleculeType/maxPhase/fullMolformula/
// fullMwt/alogp/heavyAtoms 与目录卡全字段 match 3/3（prefName/
// maxPhase null 如实保留）。totalResults=2921148 仍为
// page_meta.total_count 分子记录总数口径，非全部 ChEMBL 数据。
import type { ChemblCatalogCard } from './chembl-molecule-catalog-card';
export interface ChemblReadbackEntry { id: string; prefName: string | null; moleculeType: string; maxPhase: number | null; fullMolformula: string; fullMwt: string; alogp: string; heavyAtoms: number; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface ChemblTrueReadback { source: 'chembl-molecule'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: ChemblReadbackEntry[]; accepted: false; price: null; }
export function validateChemblTrueReadback(card: ChemblCatalogCard, rb: any): ChemblTrueReadback {
  if (!rb || rb.source !== 'chembl-molecule' || rb.trueReadback !== 'done') throw new Error('chembl-molecule readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('chembl-molecule readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('chembl-molecule readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.prefName !== c.prefName || e.moleculeType !== c.moleculeType || e.maxPhase !== c.maxPhase || e.fullMolformula !== c.fullMolformula || e.fullMwt !== c.fullMwt || e.alogp !== c.alogp || e.heavyAtoms !== c.heavyAtoms || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`chembl-molecule readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('chembl-molecule readback accepted/price');
  return rb as ChemblTrueReadback;
}
