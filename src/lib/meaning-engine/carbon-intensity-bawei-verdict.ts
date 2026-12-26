// 碳强度八维更新（CMD254·liudi-real-s3ag-1225）：真读+许可+机构
// 补维后 8pass/0pending。commercialAll=true（CC BY 4.0）须署名
// 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CarbonIntensityCatalogCard } from './carbon-intensity-catalog-card';
import { judgeCarbonIntensityBaweiInitial, type CarbonIntensityBaweiDim } from './carbon-intensity-send-judge-pack';
import { validateCarbonTrueReadback } from './carbon-intensity-true-readback';
import { validateCarbonLicenseCheck } from './carbon-intensity-license-check';
export interface CarbonBaweiVerdict { source: 'carbon-intensity-gb'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CarbonIntensityBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCarbonBawei(card: CarbonIntensityCatalogCard, readback: unknown, license: unknown): CarbonBaweiVerdict {
  const initial = judgeCarbonIntensityBaweiInitial(card);
  const rb = validateCarbonTrueReadback(card, readback);
  const lic = validateCarbonLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same-endpoint refetch byte-identical sha=${rb.refetchSha256} checked=${rb.checked} match=${rb.matchCount}/3 intervals=${rb.entries.map(e => e.from).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `CC BY 4.0 checked commercialAll=true source-only attributionRequired=true pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`carbon bawei fail: ${failedDims.join(',')}`);
  return { source: 'carbon-intensity-gb', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
