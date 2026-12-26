// Materials Project OPTIMADE 晶体结构目录 真读回读校验（CMD254·liudi-real-s6k94-1225）
// 复抓 optimade.materialsproject.org/v1/structures?page_limit=3
// HTTP200 10082B 与目录卡同字节，sha 差仅 volatile meta.time_stamp，
// structureId/formulaReduced/nelements/elements match 3/3。
// refetchTotalResults=154387 为 meta.data_available 结构总数口径，
// page_limit=3 查询量样本前三非全部明细，
// 不收 lattice_vectors/cartesian_site_positions/species 明细。
import type { OptimadeStructuresCatalogCard } from './optimade-structures-catalog-card';
export interface OptimadeStructuresReadbackEntry { structureId: string; httpStatus: number; match: boolean; }
export interface OptimadeStructuresTrueReadback { source: 'optimade-structures'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OptimadeStructuresReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateOptimadeStructuresTrueReadback(card: OptimadeStructuresCatalogCard, rb: any): OptimadeStructuresTrueReadback {
  if (!rb || rb.source !== 'optimade-structures' || rb.trueReadback !== 'done') throw new Error('optimade-structures readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('optimade-structures readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 154387 || rb.refetchBytes !== 10082 || rb.refetchSha256 !== 'd20a3526547ffbaccaa8950284b048f7763ccba8d1533a0aed9289c9ca179e3c' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('optimade-structures readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.structureId !== c.structureId || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`optimade-structures readback entry mismatch ${e.structureId}`);
  });
  if (!String(rb.note).includes('volatile meta.time_stamp') || !String(rb.note).includes('meta.data_available') || !String(rb.note).includes('species detail excluded')) throw new Error('optimade-structures readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('optimade-structures readback accepted/price');
  return rb as OptimadeStructuresTrueReadback;
}
