// 意义引擎第一百零二门 OpenLigaDB 足球联赛清单草案核（CMD254·liudi-real-s6g1-1225）
// 侦察真抓:OpenLigaDB 官方 getavailableleagues API(无 key),全量联赛清单;
// 返回数组长度 853 为可用联赛清单口径,样本为清单前三条,非全部联赛
// 明细。足球联赛目录域,与 MLB 球队、Jolpica F1 车手、Dog API 犬种
// 不同域。样本只收 leagueId/leagueName/leagueShortcut/leagueSeason/
// sportName,不收其他字段;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。
// 候选留痕:Nager.Date 美国假期与 GOV.UK bank holidays 同假期域未选、
// DataUSA 探针 HTTP404、Openverse 探针 HTTP429、Art Institute Chicago
// 探针 HTTP403、Open Brewery DB 探针 HTTP403,均未绕。
export interface OpenligadbLeagueEntry {
  leagueId: number; leagueName: string; leagueShortcut: string;
  leagueSeason: string; sportName: string;
}
export interface OpenligadbLeaguesCatalogDraft {
  source: 'openligadb-leagues'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpenligadbLeagueEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENLIGADB_LEAGUES_ENDPOINT = 'https://api.openligadb.de/getavailableleagues';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`openligadb-leagues ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseOpenligadbLeagues(jsonText: string, limit = 3): { total: number; entries: OpenligadbLeagueEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('openligadb-leagues json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('openligadb-leagues data missing');
  const entries: OpenligadbLeagueEntry[] = [];
  for (const raw of root) {
    const s = rec(raw, 'league');
    if (!Number.isInteger(s.leagueId) || (s.leagueId as number) <= 0) throw new Error('openligadb-leagues leagueId invalid');
    if (typeof s.leagueName !== 'string' || s.leagueName.length === 0) throw new Error('openligadb-leagues leagueName invalid');
    if (typeof s.leagueShortcut !== 'string' || s.leagueShortcut.length === 0) throw new Error('openligadb-leagues leagueShortcut invalid');
    if (typeof s.leagueSeason !== 'string' || !/^\d{4}$/.test(s.leagueSeason)) throw new Error('openligadb-leagues leagueSeason invalid');
    const sport = rec(s.sport, 'sport');
    if (typeof sport.sportName !== 'string' || sport.sportName.length === 0) throw new Error('openligadb-leagues sportName invalid');
    if (entries.length < limit) entries.push({ leagueId: s.leagueId as number, leagueName: s.leagueName, leagueShortcut: s.leagueShortcut, leagueSeason: s.leagueSeason, sportName: sport.sportName });
  }
  return { total: root.length, entries };
}
export function verifyOpenligadbLeaguesCatalogDraft(d: OpenligadbLeaguesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openligadb-leagues') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENLIGADB_LEAGUES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('available leagues list')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.leagueId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.leagueId) || e.leagueId <= 0) errors.push(`leagueId:${e.leagueId}`);
    if (!e.leagueName) errors.push(`leagueName:${e.leagueId}`);
    if (!e.leagueShortcut) errors.push(`leagueShortcut:${e.leagueId}`);
    if (!/^\d{4}$/.test(e.leagueSeason)) errors.push(`leagueSeason:${e.leagueId}`);
    if (!e.sportName) errors.push(`sportName:${e.leagueId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
