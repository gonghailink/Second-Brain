// EPA 八维更新（CMD254·liudi-real-s6af-1225）：真读+许可+机构补维后
// 8pass/0pending。commercialAll=false（checked-restricted）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { EpaTriCatalogCard } from './epa-tri-catalog-card';
import { judgeEpaBaweiInitial, type EpaBaweiDim } from './epa-tri-send-judge-pack';
import { validateEpaTrueReadback } from './epa-tri-true-readback';
import { validateEpaLicenseCheck } from './epa-tri-license-check';
export interface EpaBaweiVerdict { source: 'epa-tri'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EpaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEpaBawei(card: EpaTriCatalogCard, readback: unknown, license: unknown): EpaBaweiVerdict {
  const initial = judgeEpaBaweiInitial(card);
  const rb = validateEpaTrueReadback(card, readback);
  const lic = validateEpaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-facility refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.triFacilityId).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `EPA checked-restricted non-commercial freely distributed, commercial use may be protected commercialAll=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}; Envirofacts single point of access to U.S. EPA data, databases include TRI`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`epa bawei fail: ${failedDims.join(',')}`);
  return { source: 'epa-tri', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
