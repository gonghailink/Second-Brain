// MLB 球队八维更新（CMD254·liudi-real-s1bd-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（仅个人非商用非批量，商用须 MLBAM
// 事先书面授权停报掌舵人）；sendJudge 未送达恒 pending，pass≠闭环。
import type { MlbTeamsCatalogCard } from './mlb-teams-catalog-card';
import { judgeMlbTeamsBaweiInitial, type MlbTeamsBaweiDim } from './mlb-teams-send-judge-pack';
import { validateMlbTeamsTrueReadback } from './mlb-teams-true-readback';
import { validateMlbTeamsLicenseCheck } from './mlb-teams-license-check';
export interface MlbTeamsBaweiVerdict { source: 'mlb-teams'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MlbTeamsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMlbTeamsBawei(card: MlbTeamsCatalogCard, readback: unknown, license: unknown): MlbTeamsBaweiVerdict {
  const initial = judgeMlbTeamsBaweiInitial(card);
  const rb = validateMlbTeamsTrueReadback(card, readback);
  const lic = validateMlbTeamsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-team checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: MLBAM proprietary, only individual non-commercial non-bulk use, other/commercial use prohibited without prior written authorization; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`mlb-teams bawei fail: ${failedDims.join(',')}`);
  return { source: 'mlb-teams', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
