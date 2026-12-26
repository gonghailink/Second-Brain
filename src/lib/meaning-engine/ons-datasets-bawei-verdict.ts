// ONS 八维更新（CMD254·liudi-real-s6d3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { OnsCatalogCard } from './ons-datasets-catalog-card';
import { judgeOnsBaweiInitial, type OnsBaweiDim } from './ons-datasets-send-judge-pack';
import { validateOnsTrueReadback } from './ons-datasets-true-readback';
import { validateOnsLicenseCheck } from './ons-datasets-license-check';
export interface OnsBaweiVerdict { source: 'ons-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OnsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOnsBawei(card: OnsCatalogCard, readback: unknown, license: unknown): OnsBaweiVerdict {
  const initial = judgeOnsBaweiInitial(card);
  const rb = validateOnsTrueReadback(card, readback);
  const lic = validateOnsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official datasets/{id} refetch checked=${rb.checked} match=${rb.matchCount}/3 total=${rb.refetchTotalResults} ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: most content Crown copyright under OGL, some content exempt; developer page OGL v3.0 except where otherwise stated, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ons bawei fail: ${failedDims.join(',')}`);
  return { source: 'ons-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
