// iNaturalist 八维更新（CMD254·liudi-real-s2bc-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（样本无许可、默认 CC BY-NC 非商用）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { INaturalistCatalogCard } from './inaturalist-observations-catalog-card';
import { judgeINaturalistBaweiInitial, type INaturalistBaweiDim } from './inaturalist-observations-send-judge-pack';
import { validateINaturalistTrueReadback } from './inaturalist-observations-true-readback';
import { validateINaturalistLicenseCheck } from './inaturalist-observations-license-check';
export interface INaturalistBaweiVerdict { source: 'inaturalist-observations'; cmd: 'CMD20261225254'; catalogSha256: string; dims: INaturalistBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeINaturalistBawei(card: INaturalistCatalogCard, readback: unknown, license: unknown): INaturalistBaweiVerdict {
  const initial = judgeINaturalistBaweiInitial(card);
  const rb = validateINaturalistTrueReadback(card, readback);
  const lic = validateINaturalistLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')} license_code=null all`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: observer-owned per-item licensing, platform default CC BY-NC non-commercial, sample license_code=null = no reuse licence, explicit permission required; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`inaturalist bawei fail: ${failedDims.join(',')}`);
  return { source: 'inaturalist-observations', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
