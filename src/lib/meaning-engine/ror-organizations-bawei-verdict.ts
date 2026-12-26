// ROR 八维更新（CMD254·liudi-real-s6bp-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅 ROR IDs/元数据 CC0 范围；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { RorOrganizationsCatalogCard } from './ror-organizations-catalog-card';
import { judgeRorBaweiInitial, type RorBaweiDim } from './ror-organizations-send-judge-pack';
import { validateRorTrueReadback } from './ror-organizations-true-readback';
import { validateRorLicenseCheck } from './ror-organizations-license-check';
export interface RorBaweiVerdict { source: 'ror-organizations'; cmd: 'CMD20261225254'; catalogSha256: string; dims: RorBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeRorBawei(card: RorOrganizationsCatalogCard, readback: unknown, license: unknown): RorBaweiVerdict {
  const initial = judgeRorBaweiInitial(card);
  const rb = validateRorTrueReadback(card, readback);
  const lic = validateRorLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official api.ror.org/v2/organizations refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: ROR IDs and metadata under CC0 1.0 Universal Public Domain Dedication, freely and openly available without restrictions; commercialAll=true ROR IDs/metadata scope only, GeoNames location data CC BY 4.0 excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ror bawei fail: ${failedDims.join(',')}`);
  return { source: 'ror-organizations', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
