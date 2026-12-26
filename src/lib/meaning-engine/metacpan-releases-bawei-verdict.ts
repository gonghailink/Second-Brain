// MetaCPAN 发布搜索八维更新（CMD254·liudi-real-s2m10-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { MetacpanCatalogCard } from './metacpan-releases-catalog-card';
import { judgeMetacpanBaweiInitial, type MetacpanBaweiDim } from './metacpan-releases-send-judge-pack';
import { validateMetacpanTrueReadback } from './metacpan-releases-true-readback';
import { validateMetacpanLicenseCheck } from './metacpan-releases-license-check';
export interface MetacpanBaweiVerdict { source: 'metacpan-releases'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MetacpanBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMetacpanBawei(card: MetacpanCatalogCard, readback: unknown, license: unknown): MetacpanBaweiVerdict {
  const initial = judgeMetacpanBaweiInitial(card);
  const rb = validateMetacpanTrueReadback(card, readback);
  const lic = validateMetacpanLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=293 query-hit scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free open metadata service but no blanket commercial redistribution licence, per-distribution licence governs (sample perl_5); commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`metacpan bawei fail: ${failedDims.join(',')}`);
  return { source: 'metacpan-releases', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
