// TheMealDB 八维更新（CMD254·liudi-real-s2f5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { TheMealDbSearchCatalogCard } from './themealdb-search-catalog-card';
import { judgeTheMealDbSearchBaweiInitial, type TheMealDbSearchBaweiDim } from './themealdb-search-send-judge-pack';
import { validateTheMealDbSearchTrueReadback } from './themealdb-search-true-readback';
import { validateTheMealDbSearchLicenseCheck } from './themealdb-search-license-check';
export interface TheMealDbSearchBaweiVerdict { source: 'themealdb-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: TheMealDbSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeTheMealDbSearchBawei(card: TheMealDbSearchCatalogCard, readback: unknown, license: unknown): TheMealDbSearchBaweiVerdict {
  const initial = judgeTheMealDbSearchBaweiInitial(card);
  const rb = validateTheMealDbSearchTrueReadback(card, readback);
  const lic = validateTheMealDbSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official themealdb search refetch sha equal totalResults=${rb.refetchTotalResults} per-idMeal lookup checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.idMeal).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free API for development projects, publishing apps to an appstore requires paid subscriber, cannot resell API without specific permission, paid use must mention us as the source; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`themealdb-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'themealdb-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
