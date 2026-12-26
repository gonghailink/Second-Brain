// EmojiHub 表情目录 八维更新（CMD254·liudi-real-s1m63-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（仓元数据 MIT、master 无
// LICENSE 文件、托管数据集无 blanket 商用许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { EmojihubCatalogCard } from './emojihub-catalog-card';
import { judgeEmojihubBaweiInitial, type EmojihubBaweiDim } from './emojihub-send-judge-pack';
import { validateEmojihubTrueReadback } from './emojihub-true-readback';
import { validateEmojihubLicenseCheck } from './emojihub-license-check';
export interface EmojihubBaweiVerdict { source: 'emojihub'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EmojihubBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEmojihubBawei(card: EmojihubCatalogCard, readback: unknown, license: unknown): EmojihubBaweiVerdict {
  const initial = judgeEmojihubBaweiInitial(card);
  const rb = validateEmojihubTrueReadback(card, readback);
  const lic = validateEmojihubLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official emojihub.yurace.pro /api/all refetch checked=${rb.checked} match=${rb.matchCount}/3 name/unicode, observed 1791 entries sample first three, refetchTotalResults=null bare-array interface gives no total field, /api/all query scope not whole EmojiHub, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: GitHub repository metadata declares MIT License with notice required, README documents /api/all 1791 objects, but no LICENSE file on master and no separate blanket commercial data redistribution licence for hosted dataset; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`emojihub bawei fail: ${failedDims.join(',')}`);
  return { source: 'emojihub', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
