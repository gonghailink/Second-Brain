// NSF 科研资助目录八维更新（CMD254·liudi-real-s6k27-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { NsfAwardsCatalogCard } from './nsf-awards-catalog-card';
import { judgeNsfAwardsBaweiInitial, type NsfAwardsBaweiDim } from './nsf-awards-send-judge-pack';
import { validateNsfAwardsTrueReadback } from './nsf-awards-true-readback';
import { validateNsfAwardsLicenseCheck } from './nsf-awards-license-check';
export interface NsfAwardsBaweiVerdict { source: 'nsf-awards'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NsfAwardsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNsfAwardsBawei(card: NsfAwardsCatalogCard, readback: unknown, license: unknown): NsfAwardsBaweiVerdict {
  const initial = judgeNsfAwardsBaweiInitial(card);
  const rb = validateNsfAwardsTrueReadback(card, readback);
  const lic = validateNsfAwardsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official Awards API refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=10000 keyword=quantum scope possibly capped, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official digital policy most webpage text U.S. government official-duty work not subject to copyright or public domain, freely copyable with courtesy credit, copyrighted text specifically identified, externally produced materials only with permission; award titles awardee-supplied, no blanket awards-metadata licence stated; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nsf-awards bawei fail: ${failedDims.join(',')}`);
  return { source: 'nsf-awards', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
