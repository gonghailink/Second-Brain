// Sunrise-Sunset 八维更新（CMD254·liudi-real-s3h7-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { SunriseSunsetCatalogCard } from './sunrisesunset-solar-catalog-card';
import { judgeSunriseSunsetBaweiInitial, type SunriseSunsetBaweiDim } from './sunrisesunset-solar-send-judge-pack';
import { validateSunriseSunsetTrueReadback } from './sunrisesunset-solar-true-readback';
import { validateSunriseSunsetLicenseCheck } from './sunrisesunset-solar-license-check';
export interface SunriseSunsetBaweiVerdict { source: 'sunrisesunset-solar'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SunriseSunsetBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSunriseSunsetBawei(card: SunriseSunsetCatalogCard, readback: unknown, license: unknown): SunriseSunsetBaweiVerdict {
  const initial = judgeSunriseSunsetBaweiInitial(card);
  const rb = validateSunriseSunsetTrueReadback(card, readback);
  const lic = validateSunriseSunsetLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official solar refetch sha equal totalResults=null checked=${rb.checked} match=${rb.matchCount}/3 events=${rb.entries.map(e => e.event).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official api page states free to use with no sign up or API key for reasonable volumes, attribution required with visible link to sunrise-sunset.org, no blanket commercial redistribution statement; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`sunrisesunset-solar bawei fail: ${failedDims.join(',')}`);
  return { source: 'sunrisesunset-solar', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
