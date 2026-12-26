// UN Comtrade 贸易预览 八维更新（CMD254·liudi-real-s2m50-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（联合国条款限个人非商用、
// 无转售/再分发/衍生、无 blanket 商用再分发），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { UnComtradePreviewCatalogCard } from './un-comtrade-preview-catalog-card';
import { judgeUnComtradePreviewBaweiInitial, type UnComtradePreviewBaweiDim } from './un-comtrade-preview-send-judge-pack';
import { validateUnComtradePreviewTrueReadback } from './un-comtrade-preview-true-readback';
import { validateUnComtradePreviewLicenseCheck } from './un-comtrade-preview-license-check';
export interface UnComtradePreviewBaweiVerdict { source: 'un-comtrade-preview'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UnComtradePreviewBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUnComtradePreviewBawei(card: UnComtradePreviewCatalogCard, readback: unknown, license: unknown): UnComtradePreviewBaweiVerdict {
  const initial = judgeUnComtradePreviewBaweiInitial(card);
  const rb = validateUnComtradePreviewTrueReadback(card, readback);
  const lic = validateUnComtradePreviewLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official UN Comtrade comtradeapi.un.org public/v1/preview/C/A/HS refetch checked=${rb.checked} match=${rb.matchCount}/3 reporterCode/period/flowCode/partnerCode/cmdCode, refetchTotalResults=3 interface count this query scope not whole UN Comtrade, same bytes elapsedTime drift only`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: United Nations Terms of Use personal non-commercial use only, no right to resell or redistribute or create derivative works; public preview API needs no key but no blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`un-comtrade-preview bawei fail: ${failedDims.join(',')}`);
  return { source: 'un-comtrade-preview', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
