// 意义引擎第一百二十五门 Chess.com 排行榜正式目录卡（CMD254·liudi-real-s2j1-1225）
// 草案证据（hundredtwentyfive-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=50 为 daily 类
// 返回数组长度口径（排行榜上限，非全部玩家明细），样本为 daily 前三条；
// 样本只收 playerId/rank/score/countryCode/winCount/lossCount/drawCount，
// 不收 username/name/url/avatar 个人标识明细；许可 unchecked、商用不假设。
import {
  verifyChesscomLeaderboardsCatalogDraft,
  type ChesscomLeaderboardsCatalogDraft,
} from './chesscom-leaderboards-catalog-draft';
export type ChesscomLeaderboardsCatalogCard = Omit<ChesscomLeaderboardsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateChesscomLeaderboardsCatalogCard(v: unknown): ChesscomLeaderboardsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('chesscom-leaderboards card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('chesscom-leaderboards card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ChesscomLeaderboardsCatalogDraft;
  const r = verifyChesscomLeaderboardsCatalogDraft(draft);
  if (!r.ok) throw new Error(`chesscom-leaderboards card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'pub/leaderboards daily top3') {
    throw new Error('chesscom-leaderboards query scope mismatch');
  }
  if (draft.totalResults !== 50) {
    throw new Error('chesscom-leaderboards totalResults must stay 50 daily cap scope');
  }
  const ids = draft.entries.map((e) => e.playerId);
  if (JSON.stringify(ids) !== JSON.stringify([626950192, 596687380, 52897514])) {
    throw new Error('chesscom-leaderboards entry ids incomplete');
  }
  const ranks = draft.entries.map((e) => e.rank);
  if (JSON.stringify(ranks) !== JSON.stringify([1, 2, 3])) {
    throw new Error('chesscom-leaderboards entry ranks incomplete');
  }
  for (const e of draft.entries) {
    if (!(e.score > 0) || !/^[A-Z]{2}$/.test(e.countryCode)) {
      throw new Error('chesscom-leaderboards entry identity incomplete');
    }
    for (const banned of ['username', 'name', 'url', 'avatar']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`chesscom-leaderboards entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('chesscom-leaderboards fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ChesscomLeaderboardsCatalogDraft };
