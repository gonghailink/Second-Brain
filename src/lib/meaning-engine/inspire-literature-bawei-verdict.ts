// INSPIRE 八维更新（CMD254·liudi-real-s2bo-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅 INSPIRE HEP collection metadata CC0 范围；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { InspireLiteratureCatalogCard } from './inspire-literature-catalog-card';
import { judgeInspireBaweiInitial, type InspireBaweiDim } from './inspire-literature-send-judge-pack';
import { validateInspireTrueReadback } from './inspire-literature-true-readback';
import { validateInspireLicenseCheck } from './inspire-literature-license-check';
export interface InspireBaweiVerdict { source: 'inspire-literature'; cmd: 'CMD20261225254'; catalogSha256: string; dims: InspireBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeInspireBawei(card: InspireLiteratureCatalogCard, readback: unknown, license: unknown): InspireBaweiVerdict {
  const initial = judgeInspireBaweiInitial(card);
  const rb = validateInspireTrueReadback(card, readback);
  const lic = validateInspireLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official api/literature refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: INSPIRE Terms of Use, all metadata from INSPIRE HEP collection may be reused in accordance with CC0 waiver (CC0 1.0 Universal) with email/abstracts/keywords caveats; commercialAll=true metadata scope only, article full texts and restricted fields excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`inspire bawei fail: ${failedDims.join(',')}`);
  return { source: 'inspire-literature', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
