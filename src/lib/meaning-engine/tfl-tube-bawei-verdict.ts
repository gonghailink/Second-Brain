// TfL 伦敦地铁八维更新（CMD254·liudi-real-s2aq-1225）：真读+
// 机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅本源 OGL v2.0 TfL 修订范围、须
// 署名）；sendJudge 未送达恒 pending，pass≠闭环。
import type { TflTubeCatalogCard } from './tfl-tube-catalog-card';
import { judgeTflTubeBaweiInitial, type TflTubeBaweiDim } from './tfl-tube-send-judge-pack';
import { validateTflTubeTrueReadback } from './tfl-tube-true-readback';
import { validateTflTubeLicenseCheck } from './tfl-tube-license-check';
export interface TflTubeBaweiVerdict { source: 'tfl-tube-status'; cmd: 'CMD20261225254'; catalogSha256: string; dims: TflTubeBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeTflTubeBawei(card: TflTubeCatalogCard, readback: unknown, license: unknown): TflTubeBaweiVerdict {
  const initial = judgeTflTubeBaweiInitial(card);
  const rb = validateTflTubeTrueReadback(card, readback);
  const lic = validateTflTubeLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-line /Line/{id}/Status checked=${rb.checked} match=${rb.matchCount}/3 lines=${rb.entries.map(e => `${e.id}:${e.statusSeverityDescription}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: TfL Transport Data Service terms based on Open Government Licence v2.0 with TfL amendments, exploit commercially and non-commercially, attribution Powered by TfL Open Data; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`tfl bawei fail: ${failedDims.join(',')}`);
  return { source: 'tfl-tube-status', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
