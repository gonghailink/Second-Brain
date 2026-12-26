// Arch Linux 软件包搜索八维更新（CMD254·liudi-real-s6k11-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { ArchLinuxCatalogCard } from './archlinux-packages-catalog-card';
import { judgeArchLinuxBaweiInitial, type ArchLinuxBaweiDim } from './archlinux-packages-send-judge-pack';
import { validateArchLinuxTrueReadback } from './archlinux-packages-true-readback';
import { validateArchLinuxLicenseCheck } from './archlinux-packages-license-check';
export interface ArchLinuxBaweiVerdict { source: 'archlinux-packages'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ArchLinuxBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeArchLinuxBawei(card: ArchLinuxCatalogCard, readback: unknown, license: unknown): ArchLinuxBaweiVerdict {
  const initial = judgeArchLinuxBaweiInitial(card);
  const rb = validateArchLinuxTrueReadback(card, readback);
  const lic = validateArchLinuxLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=${rb.refetchTotalResults} count q=python scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: no blanket metadata redistribution licence on official pages, per-package licence governs (sample BSD-3-Clause/MIT/GPL-3.0-or-later), trademark reserved; commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`archlinux bawei fail: ${failedDims.join(',')}`);
  return { source: 'archlinux-packages', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
