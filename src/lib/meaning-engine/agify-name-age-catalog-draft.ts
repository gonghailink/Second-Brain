// 意义引擎第一百九十三门 Agify 姓名年龄预测
// 草案核(CMD254·liudi-real-s2m55-1225)
// 侦察真抓:Agify 官方 API(无 key),name[]
// 批量查询 JSON;接口未给预测总数字段
// (per-name count 为样本量口径),totalResults=null
// 不垫数,本次实查返回 3 个姓名,样本即所查
// 三名非全部明细。姓名年龄预测域(预测非事实),
// 与既有 nationalize-name(国籍预测)等不同源,
// 已查实盘 186 件草案避重,避重复门
// 96/138/139/143/145/172。样本只收
// name/age,不收 count 明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface AgifyNameAgeEntry {
  name: string; age: number;
}
export interface AgifyNameAgeCatalogDraft {
  source: 'agify-name-age'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: AgifyNameAgeEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const AGIFY_NAME_AGE_ENDPOINT = 'https://api.agify.io?name[]=michael&name[]=mary&name[]=james';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseAgifyNameAge(payload: unknown, limit = 3): { total: number | null; entries: AgifyNameAgeEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('agify-name-age entries empty');
  const entries: AgifyNameAgeEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.age !== 'number' || !Number.isInteger(e.age)) {
      throw new Error('agify-name-age field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, age: e.age });
  }
  if (entries.length === 0) throw new Error('agify-name-age entries empty');
  return { total: null, entries };
}
export function verifyAgifyNameAgeCatalogDraft(d: AgifyNameAgeCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'agify-name-age') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== AGIFY_NAME_AGE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('sample-size')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.name));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !Number.isInteger(e.age)) errors.push(`field:${e.name}`);
    if ('count' in e) errors.push(`extra-detail:${e.name}`);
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
