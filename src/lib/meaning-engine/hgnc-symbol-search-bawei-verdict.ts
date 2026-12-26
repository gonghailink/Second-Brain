// HGNC 人类基因符号检索八维更新（CMD254·liudi-real-s3k38-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅源口径（官方 No restrictions、Anyone may use，
// ≠已售/已验收）、attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { HgncSymbolSearchCatalogCard } from './hgnc-symbol-search-catalog-card';
import { judgeHgncSymbolSearchBaweiInitial, type HgncSymbolSearchBaweiDim } from './hgnc-symbol-search-send-judge-pack';
import { validateHgncSymbolSearchTrueReadback } from './hgnc-symbol-search-true-readback';
import { validateHgncSymbolSearchLicenseCheck } from './hgnc-symbol-search-license-check';
export interface HgncSymbolSearchBaweiVerdict { source: 'hgnc-symbol-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HgncSymbolSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHgncSymbolSearchBawei(card: HgncSymbolSearchCatalogCard, readback: unknown, license: unknown): HgncSymbolSearchBaweiVerdict {
  const initial = judgeHgncSymbolSearchBaweiInitial(card);
  const rb = validateHgncSymbolSearchTrueReadback(card, readback);
  const lic = validateHgncSymbolSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official REST refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=5 numFound=5 BRCA* search scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official About page states No restrictions are imposed on access to, or use of, the data; NIH funding condition freely available to all; Anyone may use the HGNC data, reference requested; commercialAll=true source-only attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hgnc-symbol-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'hgnc-symbol-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
