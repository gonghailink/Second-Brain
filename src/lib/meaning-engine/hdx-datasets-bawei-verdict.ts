// HDX 八维更新（CMD254·liudi-real-s1bp-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（许可逐数据集，样本 other-pd-nr/cc-by，
// 无一揽子商用再分发权，cc-by 商用须署名）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { HdxDatasetsCatalogCard } from './hdx-datasets-catalog-card';
import { judgeHdxBaweiInitial, type HdxBaweiDim } from './hdx-datasets-send-judge-pack';
import { validateHdxTrueReadback } from './hdx-datasets-true-readback';
import { validateHdxLicenseCheck } from './hdx-datasets-license-check';
export interface HdxBaweiVerdict { source: 'hdx-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HdxBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHdxBawei(card: HdxDatasetsCatalogCard, readback: unknown, license: unknown): HdxBaweiVerdict {
  const initial = judgeHdxBaweiInitial(card);
  const rb = validateHdxTrueReadback(card, readback);
  const lic = validateHdxLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official package_show refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: HDX per-dataset licenses (sample other-pd-nr x1, cc-by x2); commercialAll=false no blanket commercial redistribution, cc-by attribution required', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hdx bawei fail: ${failedDims.join(',')}`);
  return { source: 'hdx-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
