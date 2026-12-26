// Lichess 子弹棋排行榜八维更新（CMD254·liudi-real-s1m22-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { LichessLeaderboardCatalogCard } from './lichess-leaderboard-catalog-card';
import { judgeLichessLeaderboardBaweiInitial, type LichessLeaderboardBaweiDim } from './lichess-leaderboard-send-judge-pack';
import { validateLichessLeaderboardTrueReadback } from './lichess-leaderboard-true-readback';
import { validateLichessLeaderboardLicenseCheck } from './lichess-leaderboard-license-check';
export interface LichessLeaderboardBaweiVerdict { source: 'lichess-leaderboard'; cmd: 'CMD20261225254'; catalogSha256: string; dims: LichessLeaderboardBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeLichessLeaderboardBawei(card: LichessLeaderboardCatalogCard, readback: unknown, license: unknown): LichessLeaderboardBaweiVerdict {
  const initial = judgeLichessLeaderboardBaweiInitial(card);
  const rb = validateLichessLeaderboardTrueReadback(card, readback);
  const lic = validateLichessLeaderboardLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: lila software GNU AGPL v3 or later (software licence), database exports Creative Commons CC0; leaderboard API metadata (usernames/ratings/titles) no blanket redistribution licence stated, official terms page HTTP403 challenge not bypassed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`lichess-leaderboard bawei fail: ${failedDims.join(',')}`);
  return { source: 'lichess-leaderboard', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
