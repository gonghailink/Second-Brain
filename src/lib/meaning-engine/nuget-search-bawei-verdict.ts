// NuGet 八维更新（CMD254·liudi-real-s2f1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { NugetSearchCatalogCard } from './nuget-search-catalog-card';
import { judgeNugetSearchBaweiInitial, type NugetSearchBaweiDim } from './nuget-search-send-judge-pack';
import { validateNugetSearchTrueReadback } from './nuget-search-true-readback';
import { validateNugetSearchLicenseCheck } from './nuget-search-license-check';
export interface NugetSearchBaweiVerdict { source: 'nuget-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NugetSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNugetSearchBawei(card: NugetSearchCatalogCard, readback: unknown, license: unknown): NugetSearchBaweiVerdict {
  const initial = judgeNugetSearchBaweiInitial(card);
  const rb = validateNugetSearchTrueReadback(card, readback);
  const lic = validateNugetSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official nuget search refetch sha equal totalResults=${rb.refetchTotalResults} per-packageid checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NuGet.org Terms bar sell/license/redistribute of Permitted Data/Offering and catalog/mirror/feed creation, per-offering terms by publisher, no blanket commercial redistribution; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nuget-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'nuget-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
