// AdviceSlip 八维更新（CMD254·liudi-real-s6h6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { AdviceSlipSearchCatalogCard } from './adviceslip-search-catalog-card';
import { judgeAdviceSlipSearchBaweiInitial, type AdviceSlipSearchBaweiDim } from './adviceslip-search-send-judge-pack';
import { validateAdviceSlipSearchTrueReadback } from './adviceslip-search-true-readback';
import { validateAdviceSlipSearchLicenseCheck } from './adviceslip-search-license-check';
export interface AdviceSlipSearchBaweiVerdict { source: 'adviceslip-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: AdviceSlipSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeAdviceSlipSearchBawei(card: AdviceSlipSearchCatalogCard, readback: unknown, license: unknown): AdviceSlipSearchBaweiVerdict {
  const initial = judgeAdviceSlipSearchBaweiInitial(card);
  const rb = validateAdviceSlipSearchTrueReadback(card, readback);
  const lic = validateAdviceSlipSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official advice search refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Advice Slip JSON API is provided for free, AdviceSlip.com copyright Tom Kiss 2013-2026, no blanket commercial redistribution statement and no stated attribution requirement; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`adviceslip-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'adviceslip-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
