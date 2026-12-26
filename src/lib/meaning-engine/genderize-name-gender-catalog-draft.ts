// 意义引擎第一百九十四门 Genderize 姓名性别预测
// 草案核(CMD254·liudi-real-s6k64-1225)
// 侦察真抓:Genderize 官方 API(无 key),name[]
// 批量查询 JSON;接口未给预测总数字段
// (per-name count 为样本量口径),totalResults=null
// 不垫数,本次实查返回 3 个姓名,样本即所查
// 三名非全部明细。姓名性别预测域(预测非事实),
// 与既有 agify-name-age(年龄预测)、
// nationalize-name(国籍预测)等不同源,
// 已查实盘 188 件草案避重,避重复门
// 96/138/139/143/145/172。候选
// OpenBreweryDB 403、Art Institute of Chicago
// 空回复均未绕行。样本只收
// name/gender/probability,不收 count 明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface GenderizeNameGenderEntry {
  name: string; gender: string; probability: number;
}
export interface GenderizeNameGenderCatalogDraft {
  source: 'genderize-name-gender'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: GenderizeNameGenderEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GENDERIZE_NAME_GENDER_ENDPOINT = 'https://api.genderize.io?name[]=michael&name[]=mary&name[]=james';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseGenderizeNameGender(payload: unknown, limit = 3): { total: number | null; entries: GenderizeNameGenderEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('genderize-name-gender entries empty');
  const entries: GenderizeNameGenderEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.gender !== 'string' || !e.gender || typeof e.probability !== 'number' || e.probability < 0 || e.probability > 1) {
      throw new Error('genderize-name-gender field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, gender: e.gender, probability: e.probability });
  }
  if (entries.length === 0) throw new Error('genderize-name-gender entries empty');
  return { total: null, entries };
}
export function verifyGenderizeNameGenderCatalogDraft(d: GenderizeNameGenderCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'genderize-name-gender') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GENDERIZE_NAME_GENDER_ENDPOINT) errors.push('endpoint');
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
    if (!e.name || !e.gender || e.probability < 0 || e.probability > 1) errors.push(`field:${e.name}`);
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
