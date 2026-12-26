// PLOS 官方检索八维更新（CMD254·liudi-real-s2c8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { PlosCatalogCard } from './plos-search-catalog-card';
import { judgePlosBaweiInitial, type PlosBaweiDim } from './plos-search-send-judge-pack';
import { validatePlosTrueReadback } from './plos-search-true-readback';
import { validatePlosLicenseCheck } from './plos-search-license-check';
export interface PlosBaweiVerdict { source: 'plos-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PlosBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePlosBawei(card: PlosCatalogCard, readback: unknown, license: unknown): PlosBaweiVerdict {
  const initial = judgePlosBaweiInitial(card);
  const rb = validatePlosTrueReadback(card, readback);
  const lic = validatePlosLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-doi checked=${rb.checked} match=${rb.matchCount}/3 dois=${rb.entries.map(e => e.doi).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: CC BY 4.0 main licence with per-article exceptions (CC BY-NC/SA/ND materials), attribution required, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`plos-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'plos-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
