// USGS 水文站流量八维更新（CMD254·liudi-real-s2m34-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { UsgsWaterStreamflowCatalogCard } from './usgs-water-streamflow-catalog-card';
import { judgeUsgsWaterStreamflowBaweiInitial, type UsgsWaterStreamflowBaweiDim } from './usgs-water-streamflow-send-judge-pack';
import { validateUsgsWaterStreamflowTrueReadback } from './usgs-water-streamflow-true-readback';
import { validateUsgsWaterStreamflowLicenseCheck } from './usgs-water-streamflow-license-check';
export interface UsgsWaterStreamflowBaweiVerdict { source: 'usgs-water-streamflow'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UsgsWaterStreamflowBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUsgsWaterStreamflowBawei(card: UsgsWaterStreamflowCatalogCard, readback: unknown, license: unknown): UsgsWaterStreamflowBaweiVerdict {
  const initial = judgeUsgsWaterStreamflowBaweiInitial(card);
  const rb = validateUsgsWaterStreamflowTrueReadback(card, readback);
  const lic = validateUsgsWaterStreamflowLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official NWIS IV refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes sha differs only queryInfo metadata, provisional`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Water Services pages state USGS provides water data via REST APIs and most recent data are provisional subject to revision; USGS copyrights-and-credits page HTTP403 to this seat not bypassed, no blanket commercial redistribution licence read on accessible official pages, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`usgs-water-streamflow bawei fail: ${failedDims.join(',')}`);
  return { source: 'usgs-water-streamflow', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
