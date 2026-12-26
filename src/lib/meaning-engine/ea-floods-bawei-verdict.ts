// EA 洪水预警八维更新（CMD254·liudi-real-s1av-1225）：真读+机构+
// 许可补维齐，8pass/0pending verdict pass。commercialAll=true 仅
// 本源 OGL v3.0 须署名；sendJudge 未送达恒 pending，pass≠闭环。
import type { EaFloodsCatalogCard } from './ea-floods-catalog-card';
import { judgeEaFloodsBaweiInitial, type EaFloodsBaweiDim } from './ea-floods-send-judge-pack';
import { validateEaFloodsTrueReadback } from './ea-floods-true-readback';
import { validateEaFloodsLicenseCheck } from './ea-floods-license-check';
export interface EaFloodsBaweiVerdict { source: 'ea-floods'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EaFloodsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEaFloodsBawei(card: EaFloodsCatalogCard, readback: unknown, license: unknown): EaFloodsBaweiVerdict {
  const initial = judgeEaFloodsBaweiInitial(card);
  const rb = validateEaFloodsTrueReadback(card, readback);
  const lic = validateEaFloodsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-floodAreaID /id/floods/{id} checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.floodAreaID).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} meta publisher=Environment Agency pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Open Government Licence v3.0, exploit commercially and non-commercially with attribution; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ea-floods bawei fail: ${failedDims.join(',')}`);
  return { source: 'ea-floods', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
