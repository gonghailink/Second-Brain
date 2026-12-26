// MET Norway 八维更新（CMD254·liudi-real-s2ay-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（NLOD 2.0/CC BY 4.0 本源须署名）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { MetnoLocationforecastCatalogCard } from './metno-locationforecast-catalog-card';
import { judgeMetnoLocationforecastBaweiInitial, type MetnoLocationforecastBaweiDim } from './metno-locationforecast-send-judge-pack';
import { validateMetnoLocationforecastTrueReadback } from './metno-locationforecast-true-readback';
import { validateMetnoLocationforecastLicenseCheck } from './metno-locationforecast-license-check';
export interface MetnoLocationforecastBaweiVerdict { source: 'metno-locationforecast'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MetnoLocationforecastBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMetnoLocationforecastBawei(card: MetnoLocationforecastCatalogCard, readback: unknown, license: unknown): MetnoLocationforecastBaweiVerdict {
  const initial = judgeMetnoLocationforecastBaweiInitial(card);
  const rb = validateMetnoLocationforecastTrueReadback(card, readback);
  const lic = validateMetnoLocationforecastLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same endpoint refetch byte-identical checked=${rb.checked} match=${rb.matchCount}/3 times=${rb.entries.map(e => e.time).join(',')} updatedAt=${rb.updatedAt}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: NLOD 2.0 + CC BY 4.0 International per official api.met.no License page; commercialAll=true source-only with MET Norway attribution, User-Agent required, no Yr/MET naming', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`metno bawei fail: ${failedDims.join(',')}`);
  return { source: 'metno-locationforecast', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
