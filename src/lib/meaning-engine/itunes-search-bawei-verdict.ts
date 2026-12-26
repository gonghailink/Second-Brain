// Apple iTunes Search 八维更新（CMD254·liudi-real-s6an-1225）：真读+许可+机构
// 补维后 8pass/0pending。commercialAll=false（Promo Content 推广限定）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ItunesSearchCatalogCard } from './itunes-search-catalog-card';
import { judgeItunesSearchBaweiInitial, type ItunesSearchBaweiDim } from './itunes-search-send-judge-pack';
import { validateItunesSearchTrueReadback } from './itunes-search-true-readback';
import { validateItunesSearchLicenseCheck } from './itunes-search-license-check';
export interface ItunesSearchBaweiVerdict { source: 'apple-itunes-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ItunesSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeItunesSearchBawei(card: ItunesSearchCatalogCard, readback: unknown, license: unknown): ItunesSearchBaweiVerdict {
  const initial = judgeItunesSearchBaweiInitial(card);
  const rb = validateItunesSearchTrueReadback(card, readback);
  const lic = validateItunesSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-trackId lookup refetch checked=${rb.checked} match=${rb.matchCount}/3 trackIds=${rb.entries.map(e => e.trackId).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `Promo Content promote-only checked-restricted commercialAll=false attributionRequired=true pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} (search-api Legal)`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`itunes-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'apple-itunes-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
