// 意义引擎第一百六十五门 Lichess 子弹棋排行榜草案核
// (CMD254·liudi-real-s1m20-1225)
// 侦察真抓:Lichess 官方 API(无 key),player/top/3/bullet;
// 接口未给排行榜总数,totalResults=null 不垫数,样本前三
// 非全部明细。国际象棋在线评级榜域,与既有 Chess.com
// 排行榜/Codeforces 赛事不同源,避重复门 96/138/139/
// 143/145。样本只收 id/username/rating/progress/title,
// 不收个人资料/对局/邮箱;许可未核、商用不假设,送判/
// 八维/真读恒 pending。候选 OpenAlex 503 搜索暂停、
// Art Institute of Chicago 403 挑战页,均未绕、如实留痕。
export interface LichessLeaderboardEntry {
  id: string; username: string; rating: number; progress: number;
  title: string | null;
}
export interface LichessLeaderboardCatalogDraft {
  source: 'lichess-leaderboard'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: LichessLeaderboardEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const LICHESS_LEADERBOARD_ENDPOINT = 'https://lichess.org/api/player/top/3/bullet';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`lichess-leaderboard ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`lichess-leaderboard ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`lichess-leaderboard ${w} invalid`);
  return v;
}
export function parseLichessLeaderboard(jsonText: string, limit = 3): { total: number | null; entries: LichessLeaderboardEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('lichess-leaderboard json invalid'); }
  const users = rec(root, 'root').users;
  if (!Array.isArray(users) || users.length === 0) throw new Error('lichess-leaderboard users empty');
  const entries: LichessLeaderboardEntry[] = [];
  for (const item of users) {
    const e = rec(item, 'user');
    const bullet = rec(rec(e.perfs, 'perfs').bullet, 'bullet');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'),
      username: str(e.username, 'username'),
      rating: num(bullet.rating, 'rating'),
      progress: num(bullet.progress, 'progress'),
      title: typeof e.title === 'string' && e.title.length > 0 ? e.title : null,
    });
  }
  return { total: null, entries };
}
export function verifyLichessLeaderboardCatalogDraft(d: LichessLeaderboardCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'lichess-leaderboard') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== LICHESS_LEADERBOARD_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.username || !Number.isFinite(e.rating) || !Number.isFinite(e.progress)) errors.push(`field:${e.id}`);
    if ('profile' in e || 'email' in e || 'games' in e) errors.push(`extra-detail:${e.id}`);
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
