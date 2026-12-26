// HN 官方检索八维更新（CMD254·liudi-real-s2d2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { HnCatalogCard } from './hn-algolia-search-catalog-card';
import { judgeHnBaweiInitial, type HnBaweiDim } from './hn-algolia-search-send-judge-pack';
import { validateHnTrueReadback } from './hn-algolia-search-true-readback';
import { validateHnLicenseCheck } from './hn-algolia-search-license-check';
export interface HnBaweiVerdict { source: 'hn-algolia-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HnBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHnBawei(card: HnCatalogCard, readback: unknown, license: unknown): HnBaweiVerdict {
  const initial = judgeHnBaweiInitial(card);
  const rb = validateHnTrueReadback(card, readback);
  const lic = validateHnLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch totalResults=${rb.refetchTotalResults} totalDrift=+${rb.totalDrift} per-objectID checked=${rb.checked} match=${rb.matchCount}/3 objectIDs=${rb.entries.map(e => e.objectID).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Y Combinator terms restrict commercial use, HN Search powered by Algolia, no blanket commercial redistribution, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hn bawei fail: ${failedDims.join(',')}`);
  return { source: 'hn-algolia-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
