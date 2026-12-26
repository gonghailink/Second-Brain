// 意义引擎第一百二十五门 Chess.com 排行榜目录草案核
// (CMD254·liudi-real-s2i5-1225)
// 侦察真抓:Chess.com Published-Data API(无 key),/pub/leaderboards
// 十一类排行榜;totalResults=50 为 daily 类返回数组长度口径
// (排行榜上限,非全部玩家明细已明标),样本为 daily 前三条。
// 国际象棋等级分排行榜域,与 Codeforces 竞赛、OpenDota 英雄、
// Jolpica F1 车手不同域。样本只收 playerId/rank/score/countryCode/
// winCount/lossCount/drawCount,不收 username/name/url/avatar 等
// 个人标识明细;许可未核、商用不假设,送判/八维/真读恒 pending,
// 不绕、不取钥匙。
// 候选留痕:crt.sh HTTP502 未选、SpaceX API HTTP522 未选、
// MusicBrainz HTTP503 未选、Xeno-canto v2 HTTP404 停用未选、
// Art Institute of Chicago HTTP403 未选不绕、OpenAlex HTTP503
// 匿名搜索暂停未选不取钥匙,均未绕。
export interface ChesscomLeaderboardEntry {
  playerId: number; rank: number; score: number; countryCode: string;
  winCount: number; lossCount: number; drawCount: number;
}
export interface ChesscomLeaderboardsCatalogDraft {
  source: 'chesscom-leaderboards'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ChesscomLeaderboardEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CHESSCOM_LEADERBOARDS_ENDPOINT = 'https://api.chess.com/pub/leaderboards';
const SHA256_RE = /^[0-9a-f]{64}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`chesscom-leaderboards ${w} not object`);
  return v as Record<string, unknown>;
}
function posInt(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw new Error(`chesscom-leaderboards ${w} invalid`);
  return v;
}
function nonNegInt(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new Error(`chesscom-leaderboards ${w} invalid`);
  return v;
}
export function parseChesscomLeaderboards(jsonText: string, limit = 3): { total: number; entries: ChesscomLeaderboardEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('chesscom-leaderboards json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.daily) || r.daily.length === 0) throw new Error('chesscom-leaderboards daily missing');
  const entries: ChesscomLeaderboardEntry[] = [];
  for (const raw of r.daily) {
    const e = rec(raw, 'entry');
    const country = typeof e.country === 'string' ? e.country.split('/').pop() ?? '' : '';
    if (!COUNTRY_RE.test(country)) throw new Error('chesscom-leaderboards country invalid');
    if (entries.length < limit) entries.push({
      playerId: posInt(e.player_id, 'player_id'),
      rank: posInt(e.rank, 'rank'),
      score: posInt(e.score, 'score'),
      countryCode: country,
      winCount: nonNegInt(e.win_count, 'win_count'),
      lossCount: nonNegInt(e.loss_count, 'loss_count'),
      drawCount: nonNegInt(e.draw_count, 'draw_count'),
    });
  }
  return { total: r.daily.length, entries };
}
export function verifyChesscomLeaderboardsCatalogDraft(d: ChesscomLeaderboardsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'chesscom-leaderboards') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CHESSCOM_LEADERBOARDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('daily')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.playerId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.playerId) || e.playerId <= 0) errors.push(`playerId:${e.playerId}`);
    if (!Number.isInteger(e.rank) || e.rank <= 0) errors.push(`rank:${e.playerId}`);
    if (!Number.isInteger(e.score) || e.score <= 0) errors.push(`score:${e.playerId}`);
    if (!COUNTRY_RE.test(e.countryCode)) errors.push(`countryCode:${e.playerId}`);
    if (!(e.winCount >= 0) || !(e.lossCount >= 0) || !(e.drawCount >= 0)) errors.push(`counts:${e.playerId}`);
    if ('username' in e || 'name' in e || 'url' in e || 'avatar' in e) errors.push(`extra-identity:${e.playerId}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
