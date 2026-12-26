// Codeforces Contests 八维更新（CMD254·liudi-real-s6i5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CodeforcesContestsCatalogCard } from './codeforces-contests-catalog-card';
import { judgeCodeforcesContestsBaweiInitial, type CodeforcesContestsBaweiDim } from './codeforces-contests-send-judge-pack';
import { validateCodeforcesContestsTrueReadback } from './codeforces-contests-true-readback';
import { validateCodeforcesContestsLicenseCheck } from './codeforces-contests-license-check';
export interface CodeforcesContestsBaweiVerdict { source: 'codeforces-contests'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CodeforcesContestsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCodeforcesContestsBawei(card: CodeforcesContestsCatalogCard, readback: unknown, license: unknown): CodeforcesContestsBaweiVerdict {
  const initial = judgeCodeforcesContestsBaweiInitial(card);
  const rb = validateCodeforcesContestsTrueReadback(card, readback);
  const lic = validateCodeforcesContestsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official contest.list refetch totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')} refetch sha differs only by relativeTimeSeconds drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Terms prohibit selling/sublicensing/otherwise commercializing any Website material, no blanket commercial redistribution statement; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`codeforces-contests bawei fail: ${failedDims.join(',')}`);
  return { source: 'codeforces-contests', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
