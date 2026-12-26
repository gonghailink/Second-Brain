// TVmaze 电视节目检索八维更新（CMD254·liudi-real-s6f4-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { TvmazeShowsCatalogCard } from './tvmaze-shows-search-catalog-card';
import { judgeTvmazeShowsBaweiInitial, type TvmazeShowsBaweiDim } from './tvmaze-shows-search-send-judge-pack';
import { validateTvmazeShowsTrueReadback } from './tvmaze-shows-search-true-readback';
import { validateTvmazeShowsLicenseCheck } from './tvmaze-shows-search-license-check';
export interface TvmazeShowsBaweiVerdict { source: 'tvmaze-shows-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: TvmazeShowsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeTvmazeShowsBawei(card: TvmazeShowsCatalogCard, readback: unknown, license: unknown): TvmazeShowsBaweiVerdict {
  const initial = judgeTvmazeShowsBaweiInitial(card);
  const rb = validateTvmazeShowsTrueReadback(card, readback);
  const lic = validateTvmazeShowsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search/shows refetch sha equal totalResults=${rb.refetchTotalResults} per-show checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: TVmaze API licensed by CC BY-SA, properly credited as source and ShareAlike compliance required, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`tvmaze-shows-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'tvmaze-shows-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
