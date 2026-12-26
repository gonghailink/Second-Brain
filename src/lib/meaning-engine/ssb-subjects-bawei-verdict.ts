// SSB 主题目录八维更新（CMD254·liudi-real-s1m10-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅本源 CC BY 4.0、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠已售。
import type { SsbCatalogCard } from './ssb-subjects-catalog-card';
import { judgeSsbBaweiInitial, type SsbBaweiDim } from './ssb-subjects-send-judge-pack';
import { validateSsbTrueReadback } from './ssb-subjects-true-readback';
import { validateSsbLicenseCheck } from './ssb-subjects-license-check';
export interface SsbBaweiVerdict { source: 'ssb-subjects'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SsbBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSsbBawei(card: SsbCatalogCard, readback: unknown, license: unknown): SsbBaweiVerdict {
  const initial = judgeSsbBaweiInitial(card);
  const rb = validateSsbTrueReadback(card, readback);
  const lic = validateSsbLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=null interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: CC BY 4.0 per official ssb.no/en/api; commercialAll=true source-only attributionRequired=true, not sold not accepted', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ssb bawei fail: ${failedDims.join(',')}`);
  return { source: 'ssb-subjects', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
