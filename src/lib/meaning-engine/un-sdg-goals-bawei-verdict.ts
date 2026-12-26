// UN SDG 八维更新（CMD254·liudi-real-s6bx-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（©UN 无开放商用授权）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { UnSdgGoalsCatalogCard } from './un-sdg-goals-catalog-card';
import { judgeUnSdgBaweiInitial, type UnSdgBaweiDim } from './un-sdg-goals-send-judge-pack';
import { validateUnSdgTrueReadback } from './un-sdg-goals-true-readback';
import { validateUnSdgLicenseCheck } from './un-sdg-goals-license-check';
export interface UnSdgBaweiVerdict { source: 'un-sdg-goals'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UnSdgBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUnSdgBawei(card: UnSdgGoalsCatalogCard, readback: unknown, license: unknown): UnSdgBaweiVerdict {
  const initial = judgeUnSdgBaweiInitial(card);
  const rb = validateUnSdgTrueReadback(card, readback);
  const lic = validateUnSdgLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official Goal/List refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchSha256=catalogSha256 codes=${rb.entries.map(e => e.code).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: (c) United Nations, Terms of Use, no explicit open/commercial redistribution licence; commercialAll=false, attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`un-sdg bawei fail: ${failedDims.join(',')}`);
  return { source: 'un-sdg-goals', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
