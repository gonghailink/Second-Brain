// CatFact 八维更新（CMD254·liudi-real-s1h6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CatFactBreedsCatalogCard } from './catfact-breeds-catalog-card';
import { judgeCatFactBreedsBaweiInitial, type CatFactBreedsBaweiDim } from './catfact-breeds-send-judge-pack';
import { validateCatFactBreedsTrueReadback } from './catfact-breeds-true-readback';
import { validateCatFactBreedsLicenseCheck } from './catfact-breeds-license-check';
export interface CatFactBreedsBaweiVerdict { source: 'catfact-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CatFactBreedsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCatFactBreedsBawei(card: CatFactBreedsCatalogCard, readback: unknown, license: unknown): CatFactBreedsBaweiVerdict {
  const initial = judgeCatFactBreedsBaweiInitial(card);
  const rb = validateCatFactBreedsTrueReadback(card, readback);
  const lic = validateCatFactBreedsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official breeds refetch sha equal totalResults=${rb.refetchTotalResults} per-breed paged checked=${rb.checked} match=${rb.matchCount}/3 breeds=${rb.entries.map(e => e.breed).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official OpenAPI docs state no license terms, no blanket commercial redistribution statement for cat breed catalog data and no stated attribution requirement; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`catfact-breeds bawei fail: ${failedDims.join(',')}`);
  return { source: 'catfact-breeds', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
