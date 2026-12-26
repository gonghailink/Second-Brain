// WHO GHO 八维更新（CMD254·liudi-real-s1af-1225）：真读+许可+机构补维后
// 8pass/0pending。commercialAll=false（CC BY-NC-SA 非商用）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { WhoGhoCatalogCard } from './who-gho-catalog-card';
import { judgeWhoGhoBaweiInitial, type WhoGhoBaweiDim } from './who-gho-send-judge-pack';
import { validateWhoGhoTrueReadback } from './who-gho-true-readback';
import { validateWhoGhoLicenseCheck } from './who-gho-license-check';
export interface WhoGhoBaweiVerdict { source: 'who-gho'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WhoGhoBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWhoGhoBawei(card: WhoGhoCatalogCard, readback: unknown, license: unknown): WhoGhoBaweiVerdict {
  const initial = judgeWhoGhoBaweiInitial(card);
  const rb = validateWhoGhoTrueReadback(card, readback);
  const lic = validateWhoGhoLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-indicator refetch checked=${rb.checked} match=${rb.matchCount}/3 codes=${rb.entries.map(e => e.indicatorCode).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `WHO CC BY-NC-SA 3.0 IGO checked-restricted commercialAll=false attributionRequired=true pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} (who.int/data/gho)`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`who-gho bawei fail: ${failedDims.join(',')}`);
  return { source: 'who-gho', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
