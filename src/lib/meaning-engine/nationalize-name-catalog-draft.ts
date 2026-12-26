// 意义引擎第一百八十九门 Nationalize 姓名国籍预测
// 草案核(CMD254·liudi-real-s1m49-1225)
// 侦察真抓:nationalize.io 官方 API(无 key),
// ?name=michael JSON;接口 count=2540137
// 为该姓名样本量口径、非预测条数总数,
// totalResults=null 不垫数,本次实查返回
// 5 条国家预测,样本前三非全部明细。
// 姓名国籍预测域(预测非事实),与既有
// worldbank-countries/hipolabs 等不同源,
// 已查实盘 183 件草案避重,避重复门
// 96/138/139/143/145/172。样本只收
// countryId/probability,不收 count 明细;
// 许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface NationalizeNameEntry {
  countryId: string; probability: number;
}
export interface NationalizeNameCatalogDraft {
  source: 'nationalize-name'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: NationalizeNameEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NATIONALIZE_NAME_ENDPOINT = 'https://api.nationalize.io?name=michael';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseNationalizeName(payload: unknown, limit = 3): { total: number | null; entries: NationalizeNameEntry[] } {
  const country = (payload as Record<string, unknown> | null)?.country;
  if (!Array.isArray(country) || country.length === 0) throw new Error('nationalize-name entries empty');
  const entries: NationalizeNameEntry[] = [];
  for (const item of country) {
    const e = item as Record<string, unknown>;
    if (typeof e.country_id !== 'string' || !e.country_id || typeof e.probability !== 'number') {
      throw new Error('nationalize-name field invalid');
    }
    if (entries.length < limit) entries.push({ countryId: e.country_id, probability: e.probability });
  }
  if (entries.length === 0) throw new Error('nationalize-name entries empty');
  return { total: null, entries };
}
export function verifyNationalizeNameCatalogDraft(d: NationalizeNameCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nationalize-name') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NATIONALIZE_NAME_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('5')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.countryId));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.countryId || typeof e.probability !== 'number') errors.push(`field:${e.countryId}`);
    if ('count' in e || 'name' in e) errors.push(`extra-detail:${e.countryId}`);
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
