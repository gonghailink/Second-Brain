// USAspending 八维更新（CMD254·liudi-real-s2aa-1225）：真读+机构补维后
// 7pass/1pending（许可无明示条款），总判定 pending 不垫数；
// commercialAll=false 单列，sendJudge 未送达恒 pending，pass≠闭环。
import type { UsaspendingCatalogCard } from './usaspending-catalog-card';
import { judgeUsaspendingBaweiInitial, type UsaspendingBaweiDim } from './usaspending-send-judge-pack';
import { validateUsaspendingTrueReadback } from './usaspending-true-readback';
import { validateUsaspendingLicenseCheck } from './usaspending-license-check';
export interface UsaspendingBaweiVerdict { source: 'usaspending'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UsaspendingBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUsaspendingBawei(card: UsaspendingCatalogCard, readback: unknown, license: unknown): UsaspendingBaweiVerdict {
  const initial = judgeUsaspendingBaweiInitial(card);
  const rb = validateUsaspendingTrueReadback(card, readback);
  const lic = validateUsaspendingLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same-query refetch byte-identical sha=${rb.refetchSha256} checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.awardId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `operator=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pending' as const, evidence: `checked official pages, no explicit license/public-domain/commercial statement; commercialAll=false`, missing: '待补:USAspending 数据许可明示条款(涉商用停报掌舵人)' };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`usaspending bawei fail: ${failedDims.join(',')}`);
  return { source: 'usaspending', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
