// CFPB 八维更新（CMD254·liudi-real-s2bs-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CfpbComplaintsCatalogCard } from './cfpb-complaints-catalog-card';
import { judgeCfpbBaweiInitial, type CfpbBaweiDim } from './cfpb-complaints-send-judge-pack';
import { validateCfpbTrueReadback } from './cfpb-complaints-true-readback';
import { validateCfpbLicenseCheck } from './cfpb-complaints-license-check';
export interface CfpbBaweiVerdict { source: 'cfpb-complaints'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CfpbBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCfpbBawei(card: CfpbComplaintsCatalogCard, readback: unknown, license: unknown): CfpbBaweiVerdict {
  const initial = judgeCfpbBaweiInitial(card);
  const rb = validateCfpbTrueReadback(card, readback);
  const lic = validateCfpbLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-complaint refetch checked=${rb.checked} match=${rb.matchCount}/3 list totalResults=${rb.refetchTotalResults} ids=${rb.entries.map(e => e.complaintId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: CFPB-created information public domain with appropriate citation; complaint records include submitted content, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cfpb bawei fail: ${failedDims.join(',')}`);
  return { source: 'cfpb-complaints', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
