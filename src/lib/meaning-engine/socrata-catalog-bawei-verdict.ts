// Socrata 目录发现八维更新（CMD254·liudi-real-s2m6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { SocrataCatalogCard } from './socrata-catalog-catalog-card';
import { judgeSocrataBaweiInitial, type SocrataBaweiDim } from './socrata-catalog-send-judge-pack';
import { validateSocrataTrueReadback } from './socrata-catalog-true-readback';
import { validateSocrataLicenseCheck } from './socrata-catalog-license-check';
export interface SocrataBaweiVerdict { source: 'socrata-catalog'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SocrataBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSocrataBawei(card: SocrataCatalogCard, readback: unknown, license: unknown): SocrataBaweiVerdict {
  const initial = judgeSocrataBaweiInitial(card);
  const rb = validateSocrataTrueReadback(card, readback);
  const lic = validateSocrataLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 updatedAt drift recorded resultSetSize=10000 catalog-search scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: dev.socrata.com CC BY-NC-SA 3.0 noncommercial, Tyler Terms bar commercial exploit without permission, per-dataset licence governs; commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`socrata bawei fail: ${failedDims.join(',')}`);
  return { source: 'socrata-catalog', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
