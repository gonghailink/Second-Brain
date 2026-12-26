// 意义引擎第一百三十五门 NHL 官方积分榜目录草案核
// (CMD254·liudi-real-s3j3-1225)
// 侦察真抓:NHL official web API(无 key),/v1/standings/now
// (重定向至 dated standings 2026-12-24);接口未给总数,
// totalResults=null 诚实不垫数(standings/now 口径,样本
// standings 数组前三队,非全部球队明细已明标)。冰球联赛
// 积分榜域,与 MLB 球队、Jolpica F1 车手不同域。样本只收
// teamAbbrev/teamName/conferenceName/divisionName/
// gamesPlayed/wins/losses/otLosses/points/goalFor/
// goalAgainst,不收 logo/place/home/road/l10/streak 明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、
// 不取钥匙。候选留痕:DataUSA HTTP404、OpenAlex HTTP429、
// Quotable 空回复,均未选不绕。
export interface NhlStandingsEntry {
  teamAbbrev: string; teamName: string; conferenceName: string;
  divisionName: string; gamesPlayed: number; wins: number;
  losses: number; otLosses: number; points: number;
  goalFor: number; goalAgainst: number;
}
export interface NhlStandingsCatalogDraft {
  source: 'nhl-standings'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: NhlStandingsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NHL_STANDINGS_ENDPOINT =
  'https://api-web.nhle.com/v1/standings/now';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ABBREV_RE = /^[A-Z]{2,4}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nhl-standings ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nhl-standings ${w} invalid`);
  return v;
}
function int(v: unknown, w: string): number {
  if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`nhl-standings ${w} invalid`);
  return v as number;
}
export function parseNhlStandings(jsonText: string, limit = 3): { total: null; entries: NhlStandingsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nhl-standings json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.standings) || r.standings.length === 0) throw new Error('nhl-standings standings empty');
  const entries: NhlStandingsEntry[] = [];
  for (const item of r.standings) {
    const e = rec(item, 'entry');
    const abbrev = str(rec(e.teamAbbrev, 'teamAbbrev').default, 'teamAbbrev');
    if (!ABBREV_RE.test(abbrev)) throw new Error('nhl-standings teamAbbrev invalid');
    if (entries.length < limit) entries.push({
      teamAbbrev: abbrev,
      teamName: str(rec(e.teamName, 'teamName').default, 'teamName'),
      conferenceName: str(e.conferenceName, 'conferenceName'),
      divisionName: str(e.divisionName, 'divisionName'),
      gamesPlayed: int(e.gamesPlayed, 'gamesPlayed'),
      wins: int(e.wins, 'wins'),
      losses: int(e.losses, 'losses'),
      otLosses: int(e.otLosses, 'otLosses'),
      points: int(e.points, 'points'),
      goalFor: int(e.goalFor, 'goalFor'),
      goalAgainst: int(e.goalAgainst, 'goalAgainst'),
    });
  }
  return { total: null, entries };
}
export function verifyNhlStandingsCatalogDraft(d: NhlStandingsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nhl-standings') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NHL_STANDINGS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const abbrevs = new Set(d.entries.map((e) => e.teamAbbrev));
  if (abbrevs.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ABBREV_RE.test(e.teamAbbrev)) errors.push(`teamAbbrev:${e.teamAbbrev}`);
    if (!e.teamName || !e.conferenceName || !e.divisionName) errors.push(`name:${e.teamAbbrev}`);
    for (const k of ['gamesPlayed', 'wins', 'losses', 'otLosses', 'points', 'goalFor', 'goalAgainst'] as const) {
      if (!Number.isInteger(e[k]) || e[k] < 0) errors.push(`${k}:${e.teamAbbrev}`);
    }
    if (e.wins + e.losses + e.otLosses > e.gamesPlayed) errors.push(`record:${e.teamAbbrev}`);
    if ('teamLogo' in e || 'placeName' in e || 'homeWins' in e || 'roadWins' in e || 'l10Wins' in e || 'streakCode' in e) {
      errors.push(`extra-detail:${e.teamAbbrev}`);
    }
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
