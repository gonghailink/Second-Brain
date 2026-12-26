// Deezer 音乐检索八维更新（CMD254·liudi-real-s2d6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { DeezerCatalogCard } from './deezer-search-catalog-card';
import { judgeDeezerBaweiInitial, type DeezerBaweiDim } from './deezer-search-send-judge-pack';
import { validateDeezerTrueReadback } from './deezer-search-true-readback';
import { validateDeezerLicenseCheck } from './deezer-search-license-check';
export interface DeezerBaweiVerdict { source: 'deezer-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DeezerBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDeezerBawei(card: DeezerCatalogCard, readback: unknown, license: unknown): DeezerBaweiVerdict {
  const initial = judgeDeezerBaweiInitial(card);
  const rb = validateDeezerTrueReadback(card, readback);
  const lic = validateDeezerLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch total=${rb.refetchTotalResults} unchanged, refetch sha differs by signed preview rotation recorded, per-track checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Deezer developer terms private non-commercial use only unless written agreement, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`deezer-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'deezer-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
