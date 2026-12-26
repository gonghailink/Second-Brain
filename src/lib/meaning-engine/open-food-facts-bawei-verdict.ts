// Open Food Facts 八维更新（CMD254·liudi-real-s1aj-1225）：真读+许可+机构
// 补维后 8pass/0pending。commercialAll=false（ODbL share-alike）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenFoodFactsCatalogCard } from './open-food-facts-catalog-card';
import { judgeOpenFoodFactsBaweiInitial, type OpenFoodFactsBaweiDim } from './open-food-facts-send-judge-pack';
import { validateOpenFoodFactsTrueReadback } from './open-food-facts-true-readback';
import { validateOpenFoodFactsLicenseCheck } from './open-food-facts-license-check';
export interface OpenFoodFactsBaweiVerdict { source: 'open-food-facts'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenFoodFactsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenFoodFactsBawei(card: OpenFoodFactsCatalogCard, readback: unknown, license: unknown): OpenFoodFactsBaweiVerdict {
  const initial = judgeOpenFoodFactsBaweiInitial(card);
  const rb = validateOpenFoodFactsTrueReadback(card, readback);
  const lic = validateOpenFoodFactsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-code refetch checked=${rb.checked} match=${rb.matchCount}/3 codes=${rb.entries.map(e => e.code).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `ODbL/DbCL checked-restricted commercialAll=false attributionRequired=true pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} (terms-of-use)`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`open-food-facts bawei fail: ${failedDims.join(',')}`);
  return { source: 'open-food-facts', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
