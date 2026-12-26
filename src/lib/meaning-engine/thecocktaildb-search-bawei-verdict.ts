// TheCocktailDB 八维更新（CMD254·liudi-real-s3h3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { TheCocktailDbSearchCatalogCard } from './thecocktaildb-search-catalog-card';
import { judgeTheCocktailDbSearchBaweiInitial, type TheCocktailDbSearchBaweiDim } from './thecocktaildb-search-send-judge-pack';
import { validateTheCocktailDbSearchTrueReadback } from './thecocktaildb-search-true-readback';
import { validateTheCocktailDbSearchLicenseCheck } from './thecocktaildb-search-license-check';
export interface TheCocktailDbSearchBaweiVerdict { source: 'thecocktaildb-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: TheCocktailDbSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeTheCocktailDbSearchBawei(card: TheCocktailDbSearchCatalogCard, readback: unknown, license: unknown): TheCocktailDbSearchBaweiVerdict {
  const initial = judgeTheCocktailDbSearchBaweiInitial(card);
  const rb = validateTheCocktailDbSearchTrueReadback(card, readback);
  const lic = validateTheCocktailDbSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-drink lookup checked=${rb.checked} match=${rb.matchCount}/3 idDrinks=${rb.entries.map(e => e.idDrink).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official api.php test key development or educational use only, production appstore key requires paid Premium API (stop/report James, not opened), AGENTS.md credit TheCocktailDB and do not resell the API, no blanket commercial redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`thecocktaildb-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'thecocktaildb-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
