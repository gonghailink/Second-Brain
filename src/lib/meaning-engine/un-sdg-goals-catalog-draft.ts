// 意义引擎第六十二门 UN SDG 目标目录草案核（CMD254·liudi-real-s6bv-1225）
// 侦察真抓:UN Stats 官方 SDG API v1(无 key),Goal/List?includechildren=false;
// 返回数组长度 17 为 SDG 目标清单口径,样本为前三条,非全部目标明细展开。
// 可持续发展目标目录域,与 World Bank 指标、Eurostat 统计、DBnomics
// 数据集目录不同域。样本只收 code/title/uri,不收 description 长文;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选 IMF DataMapper 探针 HTTP 403、Census ACS 探针 HTTP 302、
// OpenSky 探针连接失败,留痕不绕、不取钥匙。
export interface UnSdgGoalEntry {
  code: string; title: string; uri: string;
}
export interface UnSdgGoalsCatalogDraft {
  source: 'un-sdg-goals'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: UnSdgGoalEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UN_SDG_GOALS_ENDPOINT = 'https://unstats.un.org/sdgapi/v1/sdg/Goal/List?includechildren=false';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`un-sdg-goals ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`un-sdg-goals ${w} invalid`);
  return v;
}
export function parseUnSdgGoals(jsonText: string, limit = 3): { total: number; entries: UnSdgGoalEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('un-sdg-goals json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('un-sdg-goals entries missing');
  const entries: UnSdgGoalEntry[] = [];
  for (const raw of root) {
    const x = rec(raw, 'goal');
    const code = str(x.code, 'code');
    if (!CODE_RE.test(code)) throw new Error(`un-sdg-goals code invalid: ${code}`);
    const uri = str(x.uri, 'uri');
    if (uri !== `/v1/sdg/Goal/${code}`) throw new Error(`un-sdg-goals uri invalid: ${code}`);
    if (entries.length < limit) {
      entries.push({ code, title: str(x.title, 'title'), uri });
    }
  }
  return { total: root.length, entries };
}
export function verifyUnSdgGoalsCatalogDraft(d: UnSdgGoalsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'un-sdg-goals') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UN_SDG_GOALS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Goal/List')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.code));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.code}`);
    if (!e.title) errors.push(`title:${e.code}`);
    if (e.uri !== `/v1/sdg/Goal/${e.code}`) errors.push(`uri:${e.code}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
