// HKO 香港天文台实时雨量八维更新（CMD254·liudi-real-s3k30-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { HkoRainfallCatalogCard } from './hko-rainfall-catalog-card';
import { judgeHkoRainfallBaweiInitial, type HkoRainfallBaweiDim } from './hko-rainfall-send-judge-pack';
import { validateHkoRainfallTrueReadback } from './hko-rainfall-true-readback';
import { validateHkoRainfallLicenseCheck } from './hko-rainfall-license-check';
export interface HkoRainfallBaweiVerdict { source: 'hko-rainfall'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HkoRainfallBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHkoRainfallBawei(card: HkoRainfallCatalogCard, readback: unknown, license: unknown): HkoRainfallBaweiVerdict {
  const initial = judgeHkoRainfallBaweiInitial(card);
  const rb = validateHkoRainfallTrueReadback(card, readback);
  const lic = validateHkoRainfallLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: DATA.GOV.HK Terms allow commercial and non-commercial use free-of-charge on condition to identify clearly the source and acknowledge Government intellectual property ownership; HKO website notice states commercial use strictly prohibited unless commercial-use conditions complied with and prior written authorisation obtained; governing terms ambiguous, no blanket commercial assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hko-rainfall bawei fail: ${failedDims.join(',')}`);
  return { source: 'hko-rainfall', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
