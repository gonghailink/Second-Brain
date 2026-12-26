// 意义引擎第一百七十门香港天文台实时雨量
// 草案核(CMD254·liudi-real-s3k28-1225)
// 侦察真抓:香港天文台官方开放数据 API(无 key),
// weather.php?dataType=rhrread&lang=en;接口未给
// 总数字段,totalResults=null 不垫数,本次 rainfall.data
// 实查 18 区,样本前三非全部明细。
// 香港实时天气雨量域,与既有 met.no 预报/NWS 警报/
// AWC METAR/日出日落不同源,已查实盘 164 件草案
// 避重,避重复门 96/138/139/143/145。
// 样本只收 place/unit/max/main,不收 temperature/
// humidity/uvindex/warningMessage;许可未核、商用
// 不假设,送判/八维/真读恒 pending。候选 JMA 预报
// API 亦 200,iDigBio 410、OpenAlex 503,如实留痕。
export interface HkoRainfallEntry {
  place: string; unit: string; max: number; main: string;
}
export interface HkoRainfallCatalogDraft {
  source: 'hko-rainfall'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: HkoRainfallEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HKO_RAINFALL_ENDPOINT = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseHkoRainfall(jsonText: string, limit = 3): { total: number | null; entries: HkoRainfallEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hko-rainfall json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('hko-rainfall root invalid');
  const r = root as Record<string, unknown>;
  const rainfall = r.rainfall as Record<string, unknown> | undefined;
  if (!rainfall || typeof rainfall !== 'object' || !Array.isArray(rainfall.data) || rainfall.data.length === 0) {
    throw new Error('hko-rainfall data invalid');
  }
  const entries: HkoRainfallEntry[] = [];
  for (const item of rainfall.data) {
    if (!item || typeof item !== 'object') throw new Error('hko-rainfall entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.place !== 'string' || !e.place || typeof e.unit !== 'string' || !e.unit
      || typeof e.max !== 'number' || typeof e.main !== 'string' || !e.main) {
      throw new Error('hko-rainfall field invalid');
    }
    if (entries.length < limit) {
      entries.push({ place: e.place, unit: e.unit, max: e.max, main: e.main });
    }
  }
  return { total: null, entries };
}
export function verifyHkoRainfallCatalogDraft(d: HkoRainfallCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hko-rainfall') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HKO_RAINFALL_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('dataType=rhrread')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const places = new Set(d.entries.map((e) => e.place));
  if (places.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.place || !e.unit || typeof e.max !== 'number' || !e.main) errors.push(`field:${e.place}`);
    if ('temperature' in e || 'humidity' in e || 'uvindex' in e || 'warningMessage' in e) errors.push(`extra-detail:${e.place}`);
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
