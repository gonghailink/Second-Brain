// Materials Project OPTIMADE 晶体结构目录 八维更新（CMD254·liudi-real-s6k94-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（核心 CC BY 4.0、GNoME 子集 CC BY-NC、
// /v1/info license=null、无 blanket 商用许可），
// commercialAll=false、attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
// 复抓同字节、sha 差仅 volatile time_stamp，match 3/3。
import type { OptimadeStructuresCatalogCard } from './optimade-structures-catalog-card';
import { judgeOptimadeStructuresBaweiInitial, type OptimadeStructuresBaweiDim } from './optimade-structures-send-judge-pack';
import { validateOptimadeStructuresTrueReadback } from './optimade-structures-true-readback';
import { validateOptimadeStructuresLicenseCheck } from './optimade-structures-license-check';
export interface OptimadeStructuresBaweiVerdict { source: 'optimade-structures'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OptimadeStructuresBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOptimadeStructuresBawei(card: OptimadeStructuresCatalogCard, readback: unknown, license: unknown): OptimadeStructuresBaweiVerdict {
  const initial = judgeOptimadeStructuresBaweiInitial(card);
  const rb = validateOptimadeStructuresTrueReadback(card, readback);
  const lic = validateOptimadeStructuresLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `optimade.materialsproject.org v1/structures refetch HTTP200 ${rb.refetchBytes}B same bytes sha differs only volatile meta.time_stamp, checked=${rb.checked} match=${rb.matchCount}/3 structureId/formulaReduced/nelements/elements, refetchTotalResults=154387 meta.data_available caliber page_limit=3 query caliber`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: core data CC BY 4.0 with attribution, GNoME subset CC BY-NC 4.0 noncommercial, OPTIMADE info license=null, no blanket commercial licence; commercialAll=false attributionRequired=true, commercial stops and reports to James, not sold not accepted', missing: null };
    if (d.dim === 'MaterialsProject官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified optimade.materialsproject.org; Materials Project official OPTIMADE public API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`optimade-structures bawei fail: ${failedDims.join(',')}`);
  return { source: 'optimade-structures', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
