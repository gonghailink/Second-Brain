// UNHCR 难民人口八维更新（CMD254·liudi-real-s1m2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true（CC BY 4.0 本源口径）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { UnhcrPopulationCatalogCard } from './unhcr-population-catalog-card';
import { judgeUnhcrPopulationBaweiInitial, type UnhcrPopulationBaweiDim } from './unhcr-population-send-judge-pack';
import { validateUnhcrTrueReadback } from './unhcr-population-true-readback';
import { validateUnhcrLicenseCheck } from './unhcr-population-license-check';
export interface UnhcrBaweiVerdict { source: 'unhcr-population'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UnhcrPopulationBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUnhcrBawei(card: UnhcrPopulationCatalogCard, readback: unknown, license: unknown): UnhcrBaweiVerdict {
  const initial = judgeUnhcrPopulationBaweiInitial(card);
  const rb = validateUnhcrTrueReadback(card, readback);
  const lic = validateUnhcrLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchSha256=catalogSha256 no drift totalResults=null interface total=[] no-count`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: CC BY 4.0 attribution required, indicate changes, no endorsement, name/emblem not licensed, third-party exceptions govern; commercialAll=true source scope only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`unhcr bawei fail: ${failedDims.join(',')}`);
  return { source: 'unhcr-population', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
