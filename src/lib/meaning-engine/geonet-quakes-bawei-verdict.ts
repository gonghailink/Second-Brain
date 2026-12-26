// GeoNet 地震八维更新（CMD254·liudi-real-s1m39-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅源口径（CC BY 3.0 NZ，≠已售/
// 已验收）、attributionRequired=true；sendJudge 未送达
// 恒 pending，pass≠闭环≠商用放行。
import type { GeonetQuakesCatalogCard } from './geonet-quakes-catalog-card';
import { judgeGeonetQuakesBaweiInitial, type GeonetQuakesBaweiDim } from './geonet-quakes-send-judge-pack';
import { validateGeonetQuakesTrueReadback } from './geonet-quakes-true-readback';
import { validateGeonetQuakesLicenseCheck } from './geonet-quakes-license-check';
export interface GeonetQuakesBaweiVerdict { source: 'geonet-quakes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GeonetQuakesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGeonetQuakesBawei(card: GeonetQuakesCatalogCard, readback: unknown, license: unknown): GeonetQuakesBaweiVerdict {
  const initial = judgeGeonetQuakesBaweiInitial(card);
  const rb = validateGeonetQuakesTrueReadback(card, readback);
  const lic = validateGeonetQuakesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official GeoNet quake?MMI=4 refetch checked=${rb.checked} match=${rb.matchCount}/3 publicID/time/locality, observed features=100 MMI=4 search scope not whole GeoNet, refetchTotalResults=null interface gives no total field, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official GeoNet about page and API docs footer state GeoNet content is copyright Earth Sciences New Zealand and is licensed under a Creative Commons Attribution 3.0 New Zealand License (CC BY 3.0 NZ); this door carries publicID/time/magnitude/mmi/locality only, commercialAll=true source-only attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`geonet-quakes bawei fail: ${failedDims.join(',')}`);
  return { source: 'geonet-quakes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
