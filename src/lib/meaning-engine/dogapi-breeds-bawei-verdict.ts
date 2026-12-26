// Dog API 犬种八维更新（CMD254·liudi-real-s2e6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DogapiBreedsCatalogCard } from './dogapi-breeds-catalog-card';
import { judgeDogapiBreedsBaweiInitial, type DogapiBreedsBaweiDim } from './dogapi-breeds-send-judge-pack';
import { validateDogapiBreedsTrueReadback } from './dogapi-breeds-true-readback';
import { validateDogapiBreedsLicenseCheck } from './dogapi-breeds-license-check';
export interface DogapiBreedsBaweiVerdict { source: 'dogapi-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DogapiBreedsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDogapiBreedsBawei(card: DogapiBreedsCatalogCard, readback: unknown, license: unknown): DogapiBreedsBaweiVerdict {
  const initial = judgeDogapiBreedsBaweiInitial(card);
  const rb = validateDogapiBreedsTrueReadback(card, readback);
  const lic = validateDogapiBreedsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official breeds refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms personal non-commercial only, attribution Powered by Dog API required, no blanket commercial redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`dogapi-breeds bawei fail: ${failedDims.join(',')}`);
  return { source: 'dogapi-breeds', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
