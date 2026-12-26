// OSRM 驾车路由八维更新（CMD254·liudi-real-s2m46-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（软件 BSD 式、底层 OSM 数据
// ODbL 署名+相同方式共享、演示服务无 blanket 商用），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { OsrmRouteDrivingCatalogCard } from './osrm-route-driving-catalog-card';
import { judgeOsrmRouteDrivingBaweiInitial, type OsrmRouteDrivingBaweiDim } from './osrm-route-driving-send-judge-pack';
import { validateOsrmRouteDrivingTrueReadback } from './osrm-route-driving-true-readback';
import { validateOsrmRouteDrivingLicenseCheck } from './osrm-route-driving-license-check';
export interface OsrmRouteDrivingBaweiVerdict { source: 'osrm-route-driving'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OsrmRouteDrivingBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOsrmRouteDrivingBawei(card: OsrmRouteDrivingCatalogCard, readback: unknown, license: unknown): OsrmRouteDrivingBaweiVerdict {
  const initial = judgeOsrmRouteDrivingBaweiInitial(card);
  const rb = validateOsrmRouteDrivingTrueReadback(card, readback);
  const lic = validateOsrmRouteDrivingLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official OSRM demo route/v1/driving Berlin three-point refetch checked=${rb.checked} match=${rb.matchCount}/3 name/lng/lat, refetchTotalResults=null interface gives no total field, Berlin three-point driving route query scope not global road network, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: OSRM software BSD-style LICENSE.TXT, underlying OpenStreetMap data ODbL credit and share-alike, no blanket commercial redistribution licence for demo routing service output; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`osrm-route-driving bawei fail: ${failedDims.join(',')}`);
  return { source: 'osrm-route-driving', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
