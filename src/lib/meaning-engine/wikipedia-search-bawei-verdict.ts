// Wikipedia 条目搜索八维更新（CMD254·liudi-real-s6c9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { WikipediaSearchCatalogCard } from './wikipedia-search-catalog-card';
import { judgeWikipediaSearchBaweiInitial, type WikipediaSearchBaweiDim } from './wikipedia-search-send-judge-pack';
import { validateWikipediaSearchTrueReadback } from './wikipedia-search-true-readback';
import { validateWikipediaSearchLicenseCheck } from './wikipedia-search-license-check';
export interface WikipediaSearchBaweiVerdict { source: 'wikipedia-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WikipediaSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWikipediaSearchBawei(card: WikipediaSearchCatalogCard, readback: unknown, license: unknown): WikipediaSearchBaweiVerdict {
  const initial = judgeWikipediaSearchBaweiInitial(card);
  const rb = validateWikipediaSearchTrueReadback(card, readback);
  const lic = validateWikipediaSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-pageid refetch checked=${rb.checked} match=${rb.matchCount}/3 list totalResults=${rb.refetchTotalResults} pageids=${rb.entries.map(e => e.pageid).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: text CC BY-SA 4.0 + GFDL, attribution and share-alike required, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`wikipedia-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'wikipedia-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
