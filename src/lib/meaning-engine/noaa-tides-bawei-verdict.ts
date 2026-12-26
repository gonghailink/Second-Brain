// NOAA 八维更新（CMD254·liudi-real-s1ab-1225）：真读+许可+机构补维后
// 8pass/0pending。commercialAll=true（public domain）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { NoaaTidesCatalogCard } from './noaa-tides-catalog-card';
import { judgeNoaaBaweiInitial, type NoaaBaweiDim } from './noaa-tides-send-judge-pack';
import { validateNoaaTrueReadback } from './noaa-tides-true-readback';
import { validateNoaaLicenseCheck } from './noaa-tides-license-check';
export interface NoaaBaweiVerdict { source: 'noaa-tides'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NoaaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNoaaBawei(card: NoaaTidesCatalogCard, readback: unknown, license: unknown): NoaaBaweiVerdict {
  const initial = judgeNoaaBaweiInitial(card);
  const rb = validateNoaaTrueReadback(card, readback);
  const lic = validateNoaaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-station refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.stationId).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `NOAA CO-OPS public domain used freely commercialAll=true attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `affiliations=${rb.entries.map(e => e.affiliations).join('/')} in station records; operator=${lic.institution}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`noaa bawei fail: ${failedDims.join(',')}`);
  return { source: 'noaa-tides', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
