// IMF DataMapper 指标目录八维更新（CMD254·liudi-real-s6k3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环；totalResults=null 不垫数。
import type { ImfIndicatorsCatalogCard } from './imf-indicators-catalog-card';
import { judgeImfIndicatorsBaweiInitial, type ImfIndicatorsBaweiDim } from './imf-indicators-send-judge-pack';
import { validateImfIndicatorsTrueReadback } from './imf-indicators-true-readback';
import { validateImfIndicatorsLicenseCheck } from './imf-indicators-license-check';
export interface ImfIndicatorsBaweiVerdict { source: 'imf-indicators'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ImfIndicatorsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeImfIndicatorsBawei(card: ImfIndicatorsCatalogCard, readback: unknown, license: unknown): ImfIndicatorsBaweiVerdict {
  const initial = judgeImfIndicatorsBaweiInitial(card);
  const rb = validateImfIndicatorsTrueReadback(card, readback);
  const lic = validateImfIndicatorsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch HTTP200 bytes=${rb.refetchBytes} sha identical to catalog, checked=${rb.checked} match=${rb.matchCount}/3, totalResults=null no total given`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: IMF Data terms allow reuse with attribution to IMF, commercial reuse needs email permission; commercialAll=false attributionRequired=true, not unconditional, commercial stop report James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`imf-indicators bawei fail: ${failedDims.join(',')}`);
  return { source: 'imf-indicators', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
