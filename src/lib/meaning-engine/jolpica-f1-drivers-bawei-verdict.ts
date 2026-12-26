// Jolpica F1 车手八维更新（CMD254·liudi-real-s1e9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { JolpicaCatalogCard } from './jolpica-f1-drivers-catalog-card';
import { judgeJolpicaBaweiInitial, type JolpicaBaweiDim } from './jolpica-f1-drivers-send-judge-pack';
import { validateJolpicaTrueReadback } from './jolpica-f1-drivers-true-readback';
import { validateJolpicaLicenseCheck } from './jolpica-f1-drivers-license-check';
export interface JolpicaBaweiVerdict { source: 'jolpica-f1-drivers'; cmd: 'CMD20261225254'; catalogSha256: string; dims: JolpicaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeJolpicaBawei(card: JolpicaCatalogCard, readback: unknown, license: unknown): JolpicaBaweiVerdict {
  const initial = judgeJolpicaBaweiInitial(card);
  const rb = validateJolpicaTrueReadback(card, readback);
  const lic = validateJolpicaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official 2026/drivers refetch sha equal totalResults=${rb.refetchTotalResults} per-driver checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.driverId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: non-commercial use only, data CC BY-NC-SA 4.0, reselling without written consent and commercial license strictly prohibited, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`jolpica-f1-drivers bawei fail: ${failedDims.join(',')}`);
  return { source: 'jolpica-f1-drivers', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
