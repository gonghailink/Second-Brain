// Nobel Prize 八维更新（CMD254·liudi-real-s2f9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅 Services 数据 CC0 口径、
// attributionRequired=false 单列；sendJudge 未送达恒
// pending，pass≠闭环。
import type { NobelPrizesCatalogCard } from './nobel-prizes-catalog-card';
import { judgeNobelPrizesBaweiInitial, type NobelPrizesBaweiDim } from './nobel-prizes-send-judge-pack';
import { validateNobelPrizesTrueReadback } from './nobel-prizes-true-readback';
import { validateNobelPrizesLicenseCheck } from './nobel-prizes-license-check';
export interface NobelPrizesBaweiVerdict { source: 'nobel-prizes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NobelPrizesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNobelPrizesBawei(card: NobelPrizesCatalogCard, readback: unknown, license: unknown): NobelPrizesBaweiVerdict {
  const initial = judgeNobelPrizesBaweiInitial(card);
  const rb = validateNobelPrizesTrueReadback(card, readback);
  const lic = validateNobelPrizesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official nobelPrizes list refetch sha equal totalResults=${rb.refetchTotalResults} per-prize checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Services free to use according to Creative Commons Zero (CC0) license, Terms prevail on conflict, trademark use restricted, cite encouraged not required; commercialAll=true Services-data scope only attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nobel-prizes bawei fail: ${failedDims.join(',')}`);
  return { source: 'nobel-prizes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
