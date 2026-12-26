// Lichess 子弹棋排行榜真读回读校验（CMD254·liudi-real-s1m22-1225）
// 复抓官方 API player/top/3/bullet，HTTP200 335B，sha 与目录卡
// 全等无漂移；身份 id/username/rating/progress/title match 3/3。
// 接口未给排行榜总数 totalResults=null 不垫数，样本前三非全部
// 明细，不收个人资料/对局/邮箱。
import type { LichessLeaderboardCatalogCard } from './lichess-leaderboard-catalog-card';
export interface LichessLeaderboardReadbackEntry { id: string; username: string; rating: number; progress: number; title: string | null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface LichessLeaderboardTrueReadback { source: 'lichess-leaderboard'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: LichessLeaderboardReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateLichessLeaderboardTrueReadback(card: LichessLeaderboardCatalogCard, rb: any): LichessLeaderboardTrueReadback {
  if (!rb || rb.source !== 'lichess-leaderboard' || rb.trueReadback !== 'done') throw new Error('lichess-leaderboard readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('lichess-leaderboard readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 335 || rb.refetchSha256 !== '4fced6234485d6ccb1289e82366bd81ce38a5680d70df5e0c9582a5cc4b5d8f0' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('lichess-leaderboard readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.username !== c.username || e.rating !== c.rating || e.progress !== c.progress || e.title !== c.title || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`lichess-leaderboard readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not Lichess whole player base')) throw new Error('lichess-leaderboard readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('lichess-leaderboard readback accepted/price');
  return rb as LichessLeaderboardTrueReadback;
}
