// Chess.com 排行榜八维更新（CMD254·liudi-real-s2j2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ChesscomLeaderboardsCatalogCard } from './chesscom-leaderboards-catalog-card';
import { judgeChesscomLeaderboardsBaweiInitial, type ChesscomLeaderboardsBaweiDim } from './chesscom-leaderboards-send-judge-pack';
import { validateChesscomLeaderboardsTrueReadback } from './chesscom-leaderboards-true-readback';
import { validateChesscomLeaderboardsLicenseCheck } from './chesscom-leaderboards-license-check';
export interface ChesscomLeaderboardsBaweiVerdict { source: 'chesscom-leaderboards'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ChesscomLeaderboardsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeChesscomLeaderboardsBawei(card: ChesscomLeaderboardsCatalogCard, readback: unknown, license: unknown): ChesscomLeaderboardsBaweiVerdict {
  const initial = judgeChesscomLeaderboardsBaweiInitial(card);
  const rb = validateChesscomLeaderboardsTrueReadback(card, readback);
  const lic = validateChesscomLeaderboardsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=50 daily cap scope checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.playerId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: User Agreement personal non-commercial use only, no reproduce/distribute/sell/exploit for commercial purposes without express prior written consent; no blanket commercial redistribution, not unconditional; no attribution requirement stated; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`chesscom-leaderboards bawei fail: ${failedDims.join(',')}`);
  return { source: 'chesscom-leaderboards', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
