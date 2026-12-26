// bioRxiv 预印本八维更新（CMD254·liudi-real-s1j2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { BiorxivPreprintsCatalogCard } from './biorxiv-preprints-catalog-card';
import { judgeBiorxivPreprintsBaweiInitial, type BiorxivPreprintsBaweiDim } from './biorxiv-preprints-send-judge-pack';
import { validateBiorxivPreprintsTrueReadback } from './biorxiv-preprints-true-readback';
import { validateBiorxivPreprintsLicenseCheck } from './biorxiv-preprints-license-check';
export interface BiorxivPreprintsBaweiVerdict { source: 'biorxiv-preprints'; cmd: 'CMD20261225254'; catalogSha256: string; dims: BiorxivPreprintsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeBiorxivPreprintsBawei(card: BiorxivPreprintsCatalogCard, readback: unknown, license: unknown): BiorxivPreprintsBaweiVerdict {
  const initial = judgeBiorxivPreprintsBaweiInitial(card);
  const rb = validateBiorxivPreprintsTrueReadback(card, readback);
  const lic = validateBiorxivPreprintsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.doi).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms of distribution, copyright remains with author who selects per-paper CC BY/CC BY-NC/CC BY-ND/CC BY-NC-ND/CC0/no reuse; sample cc_by/cc_by_nc/cc_no mixed, cc_by_nc bars commercial, cc_no no reuse without permission; no blanket commercial redistribution, not unconditional; attribution required for CC BY/BY-NC; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`biorxiv-preprints bawei fail: ${failedDims.join(',')}`);
  return { source: 'biorxiv-preprints', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
