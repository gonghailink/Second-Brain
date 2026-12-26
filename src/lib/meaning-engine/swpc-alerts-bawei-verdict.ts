// NOAA SWPC 八维更新（CMD254·liudi-real-s1c9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅本源许可单列；sendJudge 未送达恒
// pending，pass≠闭环。
import type { SwpcCatalogCard } from './swpc-alerts-catalog-card';
import { judgeSwpcBaweiInitial, type SwpcBaweiDim } from './swpc-alerts-send-judge-pack';
import { validateSwpcTrueReadback } from './swpc-alerts-true-readback';
import { validateSwpcLicenseCheck } from './swpc-alerts-license-check';
export interface SwpcBaweiVerdict { source: 'swpc-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SwpcBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSwpcBawei(card: SwpcCatalogCard, readback: unknown, license: unknown): SwpcBaweiVerdict {
  const initial = judgeSwpcBaweiInitial(card);
  const rb = validateSwpcTrueReadback(card, readback);
  const lic = validateSwpcLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official alerts.json refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=${rb.refetchTotalResults} productIds=${rb.entries.map(e => e.productId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: NWS information public domain unless specifically noted otherwise, any lawful purpose, commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`swpc bawei fail: ${failedDims.join(',')}`);
  return { source: 'swpc-alerts', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
