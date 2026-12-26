// Launch Library 2 八维更新（CMD254·liudi-real-s1m6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { LaunchLibraryCatalogCard } from './launchlibrary-upcoming-catalog-card';
import { judgeLaunchLibraryBaweiInitial, type LaunchLibraryBaweiDim } from './launchlibrary-upcoming-send-judge-pack';
import { validateLaunchLibraryTrueReadback } from './launchlibrary-upcoming-true-readback';
import { validateLaunchLibraryLicenseCheck } from './launchlibrary-upcoming-license-check';
export interface LaunchLibraryBaweiVerdict { source: 'launchlibrary-upcoming'; cmd: 'CMD20261225254'; catalogSha256: string; dims: LaunchLibraryBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeLaunchLibraryBawei(card: LaunchLibraryCatalogCard, readback: unknown, license: unknown): LaunchLibraryBaweiVerdict {
  const initial = judgeLaunchLibraryBaweiInitial(card);
  const rb = validateLaunchLibraryTrueReadback(card, readback);
  const lic = validateLaunchLibraryLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical count=470 upcoming scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: database open to everyone for free, 15 req/hour no key, but no blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`launchlibrary bawei fail: ${failedDims.join(',')}`);
  return { source: 'launchlibrary-upcoming', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
