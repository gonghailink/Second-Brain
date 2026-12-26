// 意义引擎第一百六十五门 Lichess 子弹棋排行榜正式目录卡
// (CMD254·liudi-real-s1m21-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给排行榜
// 总数 totalResults=null 不垫数，样本前三非全部明细；样本只收
// id/username/rating/progress/title，不收个人资料/对局/邮箱；
// 许可 unchecked、商用不假设。
import {
  verifyLichessLeaderboardCatalogDraft,
  type LichessLeaderboardCatalogDraft,
} from './lichess-leaderboard-catalog-draft';
export type LichessLeaderboardCatalogCard = Omit<LichessLeaderboardCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['ediz_gurel', 'knightcheckshadow', 'heisenberg01'];
export function validateLichessLeaderboardCatalogCard(v: unknown): LichessLeaderboardCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('lichess-leaderboard card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('lichess-leaderboard card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as LichessLeaderboardCatalogDraft;
  const r = verifyLichessLeaderboardCatalogDraft(draft);
  if (!r.ok) throw new Error(`lichess-leaderboard card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('lichess-leaderboard totalResults must stay null (no total given)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('lichess-leaderboard entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['profile', 'email', 'games']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`lichess-leaderboard entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('lichess-leaderboard fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { LichessLeaderboardCatalogDraft };
