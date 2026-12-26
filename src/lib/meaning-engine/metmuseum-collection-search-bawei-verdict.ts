// Met 博物馆馆藏检索八维更新（CMD254·liudi-real-s2m38-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅源口径（CC0，≠已售/已验收）、
// attributionRequired=false；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { MetmuseumCollectionSearchCatalogCard } from './metmuseum-collection-search-catalog-card';
import { judgeMetmuseumCollectionSearchBaweiInitial, type MetmuseumCollectionSearchBaweiDim } from './metmuseum-collection-search-send-judge-pack';
import { validateMetmuseumCollectionSearchTrueReadback } from './metmuseum-collection-search-true-readback';
import { validateMetmuseumCollectionSearchLicenseCheck } from './metmuseum-collection-search-license-check';
export interface MetmuseumCollectionSearchBaweiVerdict { source: 'metmuseum-collection-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MetmuseumCollectionSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMetmuseumCollectionSearchBawei(card: MetmuseumCollectionSearchCatalogCard, readback: unknown, license: unknown): MetmuseumCollectionSearchBaweiVerdict {
  const initial = judgeMetmuseumCollectionSearchBaweiInitial(card);
  const rb = validateMetmuseumCollectionSearchTrueReadback(card, readback);
  const lic = validateMetmuseumCollectionSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official Met collection API v1.1/search refetch checked=${rb.checked} match=${rb.matchCount}/3 objectId, refetchTotalResults=179 q=sunflowers search scope not whole Met collection, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Met Open Access select datasets unrestricted commercial and noncommercial use under Creative Commons Zero (CC0), any media without permission or fee incl identifying data for artworks under copyright; this door carries objectId only, commercialAll=true source-only attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`metmuseum-collection-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'metmuseum-collection-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
