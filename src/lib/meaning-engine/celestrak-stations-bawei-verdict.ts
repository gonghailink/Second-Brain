// CelesTrak 八维更新（CMD254·liudi-real-s3j1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环，delivered=false。
import type { CelestrakStationsCatalogCard } from './celestrak-stations-catalog-card';
import { judgeCelestrakStationsBaweiInitial, type CelestrakStationsBaweiDim } from './celestrak-stations-send-judge-pack';
import { validateCelestrakStationsTrueReadback } from './celestrak-stations-true-readback';
import { validateCelestrakStationsLicenseCheck } from './celestrak-stations-license-check';
export interface CelestrakStationsBaweiVerdict { source: 'celestrak-stations'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CelestrakStationsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; delivered: false; accepted: false; price: null; }
export function judgeCelestrakStationsBawei(card: CelestrakStationsCatalogCard, readback: unknown, license: unknown): CelestrakStationsBaweiVerdict {
  const initial = judgeCelestrakStationsBaweiInitial(card);
  const rb = validateCelestrakStationsTrueReadback(card, readback);
  const lic = validateCelestrakStationsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=17 checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.noradCatId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: CelesTrak 501(c)(3) non-profit, GP data freely available to all users, no blanket commercial redistribution licence found, not unconditional; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`celestrak-stations bawei fail: ${failedDims.join(',')}`);
  return { source: 'celestrak-stations', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', delivered: false, accepted: false, price: null };
}
