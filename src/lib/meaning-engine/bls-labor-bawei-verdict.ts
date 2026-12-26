// BLS 八维更新（CMD254·liudi-real-s3y-1225）：机构+许可+真读补维后
// 8pass/0pending。commercialAll=true（public domain）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { BlsLaborCatalogCard } from './bls-labor-catalog-card';
import { judgeBlsBaweiInitial, type BlsBaweiDim } from './bls-labor-send-judge-pack';
import { validateBlsTrueReadback } from './bls-labor-true-readback';
import { validateBlsLicenseCheck } from './bls-labor-license-check';
export interface BlsBaweiVerdict { source: 'bls-labor'; cmd: 'CMD20261225254'; catalogSha256: string; dims: BlsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeBlsBawei(card: BlsLaborCatalogCard, readback: unknown, license: unknown): BlsBaweiVerdict {
  const initial = judgeBlsBaweiInitial(card);
  const rb = validateBlsTrueReadback(card, readback);
  const lic = validateBlsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `official data.bls.gov series page: Series Id LNS14000000 title=${rb.seriesTitle} survey=${rb.survey} institution=${rb.institution}`, missing: null };
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official api refetch checked=${rb.checked} match=${rb.matchCount}/3 values=${rb.entries.map(e => e.value).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `BLS public domain free use without specific permission commercialAll=true attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`bls bawei fail: ${failedDims.join(',')}`);
  return { source: 'bls-labor', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
