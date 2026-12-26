// RCSB PDB 结构条目检索八维更新（CMD254·liudi-real-s1e1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅 PDB archive/API 数据范围单列（integrated
// external resource 除外）；sendJudge 未送达恒 pending，pass≠闭环。
import type { RcsbCatalogCard } from './rcsb-pdb-entries-catalog-card';
import { judgeRcsbBaweiInitial, type RcsbBaweiDim } from './rcsb-pdb-entries-send-judge-pack';
import { validateRcsbTrueReadback } from './rcsb-pdb-entries-true-readback';
import { validateRcsbLicenseCheck } from './rcsb-pdb-entries-license-check';
export interface RcsbBaweiVerdict { source: 'rcsb-pdb-entries'; cmd: 'CMD20261225254'; catalogSha256: string; dims: RcsbBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeRcsbBawei(card: RcsbCatalogCard, readback: unknown, license: unknown): RcsbBaweiVerdict {
  const initial = judgeRcsbBaweiInitial(card);
  const rb = validateRcsbTrueReadback(card, readback);
  const lic = validateRcsbLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch totalResults=${rb.refetchTotalResults} unchanged (refetch sha differs by random query_id, excluded) per-entry checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.identifier).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: PDB archive/API data CC0 1.0, commercialAll=true only for PDB archive/API data scope, integrated external resources excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`rcsb-pdb-entries bawei fail: ${failedDims.join(',')}`);
  return { source: 'rcsb-pdb-entries', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
