// 意义引擎第四十六门 MLB 球队目录草案核（CMD254·liudi-real-s1bb-1225）
// 侦察真抓:statsapi.mlb.com 官方 MLB Stats API(MLB Advanced Media,无 key),
// /api/v1/teams?sportId=1;teams 共 30 条为 sportId=1(Major League Baseball)
// 2026 赛季球队清单口径,非全部棒球球队/全部历史球队。职业棒球球队域,
// 与前四十五门不同域。只做真样本解析+草案卡校验,许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface MlbTeamsEntry {
  id: number; name: string; abbreviation: string; locationName: string;
  leagueName: string; divisionName: string; firstYearOfPlay: string; active: boolean;
}
export interface MlbTeamsCatalogDraft {
  source: 'mlb-teams'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: MlbTeamsEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MLB_TEAMS_ENDPOINT = 'https://statsapi.mlb.com/api/v1/teams?sportId=1';
export const MLB_TEAMS_TOTAL = 30;
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`mlb-teams ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`mlb-teams ${w} invalid`);
  return v;
}
export function parseMlbTeams(jsonText: string, limit = 3): { total: number; entries: MlbTeamsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('mlb-teams json invalid'); }
  const o = rec(root, 'root');
  if (typeof o.copyright !== 'string' || !o.copyright.includes('MLB Advanced Media')) throw new Error('mlb-teams copyright invalid');
  if (!Array.isArray(o.teams) || o.teams.length === 0) throw new Error('mlb-teams teams missing');
  const seen = new Set<number>(); const entries: MlbTeamsEntry[] = [];
  for (const raw of o.teams) {
    const it = rec(raw, 'teams[]');
    if (typeof it.id !== 'number' || !Number.isInteger(it.id) || it.id <= 0) throw new Error('mlb-teams id invalid');
    if (seen.has(it.id)) throw new Error(`mlb-teams entry duplicate: ${it.id}`);
    seen.add(it.id);
    const sport = rec(it.sport, 'sport');
    if (sport.id !== 1 || sport.name !== 'Major League Baseball') throw new Error('mlb-teams sport invalid');
    const league = rec(it.league, 'league');
    const division = rec(it.division, 'division');
    if (typeof it.active !== 'boolean') throw new Error('mlb-teams active invalid');
    const entry: MlbTeamsEntry = {
      id: it.id,
      name: str(it.name, 'name'),
      abbreviation: str(it.abbreviation, 'abbreviation'),
      locationName: str(it.locationName, 'locationName'),
      leagueName: str(league.name, 'league.name'),
      divisionName: str(division.name, 'division.name'),
      firstYearOfPlay: str(it.firstYearOfPlay, 'firstYearOfPlay'),
      active: it.active,
    };
    if (!/^\d{4}$/.test(entry.firstYearOfPlay)) throw new Error('mlb-teams firstYearOfPlay invalid');
    if (entries.length < limit) entries.push(entry);
  }
  return { total: o.teams.length, entries };
}
export function verifyMlbTeamsCatalogDraft(d: MlbTeamsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'mlb-teams') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MLB_TEAMS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== MLB_TEAMS_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('sportId=1')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name || !e.abbreviation || !e.locationName || !e.leagueName || !e.divisionName) errors.push(`identity:${e.id}`);
    if (!/^\d{4}$/.test(e.firstYearOfPlay)) errors.push(`firstYearOfPlay:${e.id}`);
    if (typeof e.active !== 'boolean') errors.push(`active:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
