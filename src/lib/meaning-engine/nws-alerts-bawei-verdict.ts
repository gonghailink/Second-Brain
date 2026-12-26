// NWS 八维更新（CMD254·liudi-real-s1x-1225）：真读+许可补维后 8pass/0pending。
// commercialAll=true（public domain）单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { NwsAlertsCatalogCard } from './nws-alerts-catalog-card';
import { judgeNwsBaweiInitial, type NwsBaweiDim } from './nws-alerts-send-judge-pack';
import { validateNwsTrueReadback } from './nws-alerts-true-readback';
import { validateNwsLicenseCheck } from './nws-alerts-license-check';
export interface NwsBaweiVerdict { source: 'nws-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NwsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNwsBawei(card: NwsAlertsCatalogCard, readback: unknown, license: unknown): NwsBaweiVerdict {
  const initial = judgeNwsBaweiInitial(card);
  const rb = validateNwsTrueReadback(card, readback);
  const lic = validateNwsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-alert refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `NWS public domain any lawful purpose commercialAll=true attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nws bawei fail: ${failedDims.join(',')}`);
  return { source: 'nws-alerts', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
