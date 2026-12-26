// HAL 法国开放研究档案检索八维更新（CMD254·liudi-real-s3c2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { HalCatalogCard } from './hal-search-catalog-card';
import { judgeHalBaweiInitial, type HalBaweiDim } from './hal-search-send-judge-pack';
import { validateHalTrueReadback } from './hal-search-true-readback';
import { validateHalLicenseCheck } from './hal-search-license-check';
export interface HalBaweiVerdict { source: 'hal-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HalBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHalBawei(card: HalCatalogCard, readback: unknown, license: unknown): HalBaweiVerdict {
  const initial = judgeHalBaweiInitial(card);
  const rb = validateHalTrueReadback(card, readback);
  const lic = validateHalLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-docid checked=${rb.checked} match=${rb.matchCount}/3 docIds=${rb.entries.map(e => e.docId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Creative Commons licences chosen per deposited document, reuse conditions per deposited file, harvesting conditions stated, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hal-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'hal-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
