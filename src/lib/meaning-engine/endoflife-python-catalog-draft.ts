// 意义引擎第一百九十二门 endoflife.date Python 生命周期
// 草案核(CMD254·liudi-real-s1m53-1225)
// 侦察真抓:endoflife.date 官方 API(无 key),
// /api/python.json 裸数组;接口未给总数字段,
// totalResults=null 不垫数,本次实查返回 23 个
// 周期,样本前三非全部明细。Python 发布支持
// 生命周期域,与既有 nodejs-dist(Node 发布
// 索引)等不同源,已查实盘 187 件草案避重,
// 避重复门 96/138/139/143/145/172。样本只收
// cycle/latest/eol,不收 releaseDate/support/
// pep/lts/latestReleaseDate 等明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface EndoflifePythonEntry {
  cycle: string; latest: string; eol: string;
}
export interface EndoflifePythonCatalogDraft {
  source: 'endoflife-python'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: EndoflifePythonEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ENDOFLIFE_PYTHON_ENDPOINT = 'https://endoflife.date/api/python.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseEndoflifePython(payload: unknown, limit = 3): { total: number | null; entries: EndoflifePythonEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('endoflife-python entries empty');
  const entries: EndoflifePythonEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.cycle !== 'string' || !e.cycle || typeof e.latest !== 'string' || !e.latest || typeof e.eol !== 'string' || !e.eol) {
      throw new Error('endoflife-python field invalid');
    }
    if (entries.length < limit) entries.push({ cycle: e.cycle, latest: e.latest, eol: e.eol });
  }
  if (entries.length === 0) throw new Error('endoflife-python entries empty');
  return { total: null, entries };
}
export function verifyEndoflifePythonCatalogDraft(d: EndoflifePythonCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'endoflife-python') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ENDOFLIFE_PYTHON_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('bare array')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.cycle));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.cycle || !e.latest || !e.eol) errors.push(`field:${e.cycle}`);
    if ('releaseDate' in e || 'support' in e || 'pep' in e || 'lts' in e || 'latestReleaseDate' in e) errors.push(`extra-detail:${e.cycle}`);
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
