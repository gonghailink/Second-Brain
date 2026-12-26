// 意义引擎第一百二十门 Zippopotam 邮编目录草案核
// (CMD254·liudi-real-s2i1-1225)
// 侦察真抓:Zippopotam.us API(无 key),us/ca/los angeles 城市查邮编;
// totalResults 104 为 places 数组长度口径,样本为前三条,非全部邮编明细。
// 邮政编码目录域,与 Open-Meteo 地理编码、OSM Nominatim 检索、
// CityBikes 网络、Hipolabs 高校目录不同域。
// 样本只收 postCode/placeName/state/stateAbbreviation/country/
// countryAbbreviation,不收精确经纬度;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Postcodes.io HTTP200 未选(英国单邮编域窄于全球邮编目录)、
// Genderize HTTP200 未选(姓名推断域不如邮编目录硬)、
// JokeAPI HTTP200 未选(笑话域数据硬度低),均未绕。
export interface ZippopotamPlace {
  postCode: string; placeName: string; state: string;
  stateAbbreviation: string; country: string; countryAbbreviation: string;
}
export interface ZippopotamPostalCatalogDraft {
  source: 'zippopotam-postal'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ZippopotamPlace[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ZIPPOPOTAM_POSTAL_ENDPOINT = 'https://api.zippopotam.us/us/ca/los%20angeles';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`zippopotam-postal ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`zippopotam-postal ${w} invalid`);
  return v;
}
export function parseZippopotamPostal(jsonText: string, limit = 3): { total: number; entries: ZippopotamPlace[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('zippopotam-postal json invalid'); }
  const r = rec(root, 'root');
  const country = str(r.country, 'country');
  const countryAbbreviation = str(r['country abbreviation'], 'country abbreviation');
  const state = str(r.state, 'state');
  const stateAbbreviation = str(r['state abbreviation'], 'state abbreviation');
  if (!Array.isArray(r.places) || r.places.length === 0) throw new Error('zippopotam-postal places missing');
  const entries: ZippopotamPlace[] = [];
  for (const raw of r.places) {
    const e = rec(raw, 'place');
    const postCode = str(e['post code'], 'post code');
    const placeName = str(e['place name'], 'place name');
    if (entries.length < limit) entries.push({
      postCode, placeName, state, stateAbbreviation, country, countryAbbreviation,
    });
  }
  return { total: r.places.length, entries };
}
export function verifyZippopotamPostalCatalogDraft(d: ZippopotamPostalCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'zippopotam-postal') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ZIPPOPOTAM_POSTAL_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Zippopotam')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.postCode));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.postCode) errors.push(`postCode:${e.postCode}`);
    if (!e.placeName) errors.push(`placeName:${e.postCode}`);
    if (!e.state || !/^[A-Z]{2}$/.test(e.stateAbbreviation)) errors.push(`state:${e.postCode}`);
    if (!e.country || !/^[A-Z]{2}$/.test(e.countryAbbreviation)) errors.push(`country:${e.postCode}`);
    if ('latitude' in e || 'longitude' in e) errors.push(`coordinates:${e.postCode}`);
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
