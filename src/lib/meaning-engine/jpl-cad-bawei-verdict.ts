// JPL CAD 八维更新（CMD254·liudi-real-s1c5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { JplCadCatalogCard } from './jpl-cad-catalog-card';
import { judgeJplCadBaweiInitial, type JplCadBaweiDim } from './jpl-cad-send-judge-pack';
import { validateJplCadTrueReadback } from './jpl-cad-true-readback';
import { validateJplCadLicenseCheck } from './jpl-cad-license-check';
export interface JplCadBaweiVerdict { source: 'jpl-cad'; cmd: 'CMD20261225254'; catalogSha256: string; dims: JplCadBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeJplCadBawei(card: JplCadCatalogCard, readback: unknown, license: unknown): JplCadBaweiVerdict {
  const initial = judgeJplCadBaweiInitial(card);
  const rb = validateJplCadTrueReadback(card, readback);
  const lic = validateJplCadLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-designation refetch checked=${rb.checked} match=${rb.matchCount}/3 list totalResults=${rb.refetchTotalResults} designations=${rb.entries.map(e => e.designation).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NASA content generally not subject to copyright in the US for educational or informational purposes, insignia excluded, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`jpl-cad bawei fail: ${failedDims.join(',')}`);
  return { source: 'jpl-cad', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
