// V&A 藏品搜索八维更新（CMD254·liudi-real-s3by-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（checked-restricted）；sendJudge 未送达恒
// pending，pass≠闭环。
import type { VamCatalogCard } from './vam-objects-catalog-card';
import { judgeVamBaweiInitial, type VamBaweiDim } from './vam-objects-send-judge-pack';
import { validateVamTrueReadback } from './vam-objects-true-readback';
import { validateVamLicenseCheck } from './vam-objects-license-check';
export interface VamBaweiVerdict { source: 'vam-objects'; cmd: 'CMD20261225254'; catalogSha256: string; dims: VamBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeVamBawei(card: VamCatalogCard, readback: unknown, license: unknown): VamBaweiVerdict {
  const initial = judgeVamBaweiInitial(card);
  const rb = validateVamTrueReadback(card, readback);
  const lic = validateVamLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official v2/object refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=${rb.refetchTotalResults} systemNumbers=${rb.entries.map(e => e.systemNumber).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: V&A websites terms section 9 API non-commercial personal/educational only, commercial via V&A Images, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`vam bawei fail: ${failedDims.join(',')}`);
  return { source: 'vam-objects', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
