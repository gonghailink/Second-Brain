// 意义引擎第一百二十一门 Codeforces Contests 竞赛目录草案核
// (CMD254·liudi-real-s6i3-1225)
// 侦察真抓:Codeforces API contest.list(无 key),gym=false;
// totalResults 2185 为 result 数组长度口径,样本为前三条,
// 非全部竞赛明细。竞技编程竞赛目录域,与 GitHub 仓库、
// Hacker News 检索、Jolpica F1 车手不同域。
// 样本只收 id/name/type/phase/durationSeconds/startTimeSeconds,
// 不收 frozen/relativeTimeSeconds(相对时间漂移);许可未核、
// 商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Nager.Date 公共假期 HTTP200 未选(与 GOV.UK
// bank holidays 同域)、GitLab projects HTTP200 未选(与
// GitHub 仓库域相近)、Fruityvice HTTP200 未选(水果营养域
// 不如竞赛目录硬),均未绕。
export interface CodeforcesContest {
  id: number; name: string; type: string; phase: string;
  durationSeconds: number; startTimeSeconds: number;
}
export interface CodeforcesContestsCatalogDraft {
  source: 'codeforces-contests'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CodeforcesContest[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CODEFORCES_CONTESTS_ENDPOINT = 'https://codeforces.com/api/contest.list?gym=false';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`codeforces-contests ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseCodeforcesContests(jsonText: string, limit = 3): { total: number; entries: CodeforcesContest[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('codeforces-contests json invalid'); }
  const r = rec(root, 'root');
  if (r.status !== 'OK') throw new Error('codeforces-contests status not OK');
  if (!Array.isArray(r.result) || r.result.length === 0) throw new Error('codeforces-contests result missing');
  const entries: CodeforcesContest[] = [];
  for (const raw of r.result) {
    const e = rec(raw, 'entry');
    if (!Number.isInteger(e.id) || (e.id as number) <= 0) throw new Error('codeforces-contests id invalid');
    if (typeof e.name !== 'string' || e.name.length === 0) throw new Error('codeforces-contests name invalid');
    if (typeof e.type !== 'string' || e.type.length === 0) throw new Error('codeforces-contests type invalid');
    if (typeof e.phase !== 'string' || e.phase.length === 0) throw new Error('codeforces-contests phase invalid');
    if (!Number.isInteger(e.durationSeconds) || (e.durationSeconds as number) <= 0) throw new Error('codeforces-contests durationSeconds invalid');
    if (!Number.isInteger(e.startTimeSeconds) || (e.startTimeSeconds as number) <= 0) throw new Error('codeforces-contests startTimeSeconds invalid');
    if (entries.length < limit) entries.push({
      id: e.id as number, name: e.name as string, type: e.type as string,
      phase: e.phase as string, durationSeconds: e.durationSeconds as number,
      startTimeSeconds: e.startTimeSeconds as number,
    });
  }
  return { total: r.result.length, entries };
}
export function verifyCodeforcesContestsCatalogDraft(d: CodeforcesContestsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'codeforces-contests') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CODEFORCES_CONTESTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Codeforces')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.type) errors.push(`type:${e.id}`);
    if (!e.phase) errors.push(`phase:${e.id}`);
    if (!Number.isInteger(e.durationSeconds) || e.durationSeconds <= 0) errors.push(`durationSeconds:${e.id}`);
    if (!Number.isInteger(e.startTimeSeconds) || e.startTimeSeconds <= 0) errors.push(`startTimeSeconds:${e.id}`);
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
