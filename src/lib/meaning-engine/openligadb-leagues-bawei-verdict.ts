// OpenLigaDB 八维更新（CMD254·liudi-real-s6g3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenligadbLeaguesCatalogCard } from './openligadb-leagues-catalog-card';
import { judgeOpenligadbLeaguesBaweiInitial, type OpenligadbLeaguesBaweiDim } from './openligadb-leagues-send-judge-pack';
import { validateOpenligadbLeaguesTrueReadback } from './openligadb-leagues-true-readback';
import { validateOpenligadbLeaguesLicenseCheck } from './openligadb-leagues-license-check';
export interface OpenligadbLeaguesBaweiVerdict { source: 'openligadb-leagues'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenligadbLeaguesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenligadbLeaguesBawei(card: OpenligadbLeaguesCatalogCard, readback: unknown, license: unknown): OpenligadbLeaguesBaweiVerdict {
  const initial = judgeOpenligadbLeaguesBaweiInitial(card);
  const rb = validateOpenligadbLeaguesTrueReadback(card, readback);
  const lic = validateOpenligadbLeaguesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official getavailableleagues refetch sha equal totalResults=${rb.refetchTotalResults} per-shortcut-season getmatchdata checked=${rb.checked} match=${rb.matchCount}/3 leagueIds=${rb.entries.map(e => e.leagueId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Open Database License (ODbL) 1.0, commercial use allowed with attribution and share-alike for derivative databases, club names/logos/external graphics excluded; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openligadb-leagues bawei fail: ${failedDims.join(',')}`);
  return { source: 'openligadb-leagues', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
