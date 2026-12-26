// Chess.com 排行榜真读回读校验（CMD254·liudi-real-s2j2-1225）
// 官方端点复抓 HTTP200 289975B sha 与目录卡全等、
// daily 数组长度 totalResults=50 未漂移；
// 前三条 playerId/rank/score/countryCode/winCount/
// lossCount/drawCount 与目录卡 match 3/3；
// 样本不收 username/name/url/avatar 个人标识明细。
import type { ChesscomLeaderboardsCatalogCard } from './chesscom-leaderboards-catalog-card';
export interface ChesscomLeaderboardsReadbackEntry { playerId: number; rank: number; score: number; countryCode: string; winCount: number; lossCount: number; drawCount: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ChesscomLeaderboardsTrueReadback { source: 'chesscom-leaderboards'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 50; refetchSha256: string; trueReadback: 'done'; entries: ChesscomLeaderboardsReadbackEntry[]; accepted: false; price: null; }
export function validateChesscomLeaderboardsTrueReadback(card: ChesscomLeaderboardsCatalogCard, rb: any): ChesscomLeaderboardsTrueReadback {
  if (!rb || rb.source !== 'chesscom-leaderboards' || rb.trueReadback !== 'done') throw new Error('chesscom-leaderboards readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('chesscom-leaderboards readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 50 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('chesscom-leaderboards readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.playerId !== c.playerId || e.rank !== c.rank || e.score !== c.score || e.countryCode !== c.countryCode || e.winCount !== c.winCount || e.lossCount !== c.lossCount || e.drawCount !== c.drawCount || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`chesscom-leaderboards readback entry mismatch ${e.playerId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('chesscom-leaderboards readback accepted/price');
  return rb as ChesscomLeaderboardsTrueReadback;
}
