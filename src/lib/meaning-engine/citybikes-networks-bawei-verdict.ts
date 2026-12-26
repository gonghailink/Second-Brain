// CityBikes 全球共享单车网络八维更新（CMD254·liudi-real-s6e9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CityBikesCatalogCard } from './citybikes-networks-catalog-card';
import { judgeCityBikesBaweiInitial, type CityBikesBaweiDim } from './citybikes-networks-send-judge-pack';
import { validateCityBikesTrueReadback } from './citybikes-networks-true-readback';
import { validateCityBikesLicenseCheck } from './citybikes-networks-license-check';
export interface CityBikesBaweiVerdict { source: 'citybikes-networks'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CityBikesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCityBikesBawei(card: CityBikesCatalogCard, readback: unknown, license: unknown): CityBikesBaweiVerdict {
  const initial = judgeCityBikesBaweiInitial(card);
  const rb = validateCityBikesTrueReadback(card, readback);
  const lic = validateCityBikesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official /v2/networks refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free service, must indicate use linking the project page, not exactly open data, no blanket commercial redistribution, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`citybikes-networks bawei fail: ${failedDims.join(',')}`);
  return { source: 'citybikes-networks', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
