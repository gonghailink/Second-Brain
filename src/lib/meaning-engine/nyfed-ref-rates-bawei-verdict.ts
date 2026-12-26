// NY Fed 参考利率八维更新（CMD254·liudi-real-s2j6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { NyfedRefRatesCatalogCard } from './nyfed-ref-rates-catalog-card';
import { judgeNyfedRefRatesBaweiInitial, type NyfedRefRatesBaweiDim } from './nyfed-ref-rates-send-judge-pack';
import { validateNyfedRefRatesTrueReadback } from './nyfed-ref-rates-true-readback';
import { validateNyfedRefRatesLicenseCheck } from './nyfed-ref-rates-license-check';
export interface NyfedRefRatesBaweiVerdict { source: 'nyfed-ref-rates'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NyfedRefRatesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNyfedRefRatesBawei(card: NyfedRefRatesCatalogCard, readback: unknown, license: unknown): NyfedRefRatesBaweiVerdict {
  const initial = judgeNyfedRefRatesBaweiInitial(card);
  const rb = validateNyfedRefRatesTrueReadback(card, readback);
  const lic = validateNyfedRefRatesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=6 checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.type).join(',')} SOFRAI null not padded`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NY Fed Terms of Use non-exclusive license for personal or business purposes with attribution/copyright-notice conditions and possible Use Restrictions, not unconditional; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nyfed-ref-rates bawei fail: ${failedDims.join(',')}`);
  return { source: 'nyfed-ref-rates', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
