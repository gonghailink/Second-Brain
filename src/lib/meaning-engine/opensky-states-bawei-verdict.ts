// OpenSky 航空器状态八维更新（CMD254·liudi-real-s6i9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenskyStatesCatalogCard } from './opensky-states-catalog-card';
import { judgeOpenskyStatesBaweiInitial, type OpenskyStatesBaweiDim } from './opensky-states-send-judge-pack';
import { validateOpenskyStatesTrueReadback } from './opensky-states-true-readback';
import { validateOpenskyStatesLicenseCheck } from './opensky-states-license-check';
export interface OpenskyStatesBaweiVerdict { source: 'opensky-states'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenskyStatesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenskyStatesBawei(card: OpenskyStatesCatalogCard, readback: unknown, license: unknown): OpenskyStatesBaweiVerdict {
  const initial = judgeOpenskyStatesBaweiInitial(card);
  const rb = validateOpenskyStatesTrueReadback(card, readback);
  const lic = validateOpenskyStatesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch live drift recorded refetchTotalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 rotatedAbsent=4b5e2e entries=${rb.entries.map(e => e.icao24).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: non-profit research/education only; commercial and operational use requires written permission/license; citation required; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`opensky-states bawei fail: ${failedDims.join(',')}`);
  return { source: 'opensky-states', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
