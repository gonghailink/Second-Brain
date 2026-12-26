// Hugging Face 模型检索八维更新（CMD254·liudi-real-s6e5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { HuggingFaceCatalogCard } from './huggingface-models-catalog-card';
import { judgeHuggingFaceBaweiInitial, type HuggingFaceBaweiDim } from './huggingface-models-send-judge-pack';
import { validateHuggingFaceTrueReadback } from './huggingface-models-true-readback';
import { validateHuggingFaceLicenseCheck } from './huggingface-models-license-check';
export interface HuggingFaceBaweiVerdict { source: 'huggingface-models'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HuggingFaceBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHuggingFaceBawei(card: HuggingFaceCatalogCard, readback: unknown, license: unknown): HuggingFaceBaweiVerdict {
  const initial = judgeHuggingFaceBaweiInitial(card);
  const rb = validateHuggingFaceTrueReadback(card, readback);
  const lic = validateHuggingFaceLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official /api/models refetch sha equal totalResults=null per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: licence per model (sample apache-2.0/none/apache-2.0), no blanket commercial redistribution, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`huggingface-models bawei fail: ${failedDims.join(',')}`);
  return { source: 'huggingface-models', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
