// 意义引擎第一百一十九门 Sunrise-Sunset 太阳事件时刻目录草案核
// (CMD254·liudi-real-s3h5-1225)
// 侦察真抓:Sunrise-Sunset API(无 key),London 单点 2026-12-25;
// 接口未给总数,totalResults=null 诚实不垫数,样本为同一响应
// sunrise/solar_noon/sunset 三事件,非全部地点/日期明细。
// 太阳事件时刻域,与 MET Norway 天气预报、Open-Meteo 地理编码、
// NOAA 潮汐不同域。样本只收 event/time/dayLengthSeconds/status/tzid,
// 不收 twilight 明细;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:REST Countries v3.1 探针版本已弃用(deprecated)未选、不绕,
// 并行第一百一十八门 Hipolabs 已避。
export interface SunriseSunsetEvent {
  event: string; time: string; dayLengthSeconds: number;
  status: string; tzid: string;
}
export interface SunriseSunsetCatalogDraft {
  source: 'sunrisesunset-solar'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: SunriseSunsetEvent[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SUNRISESUNSET_ENDPOINT = 'https://api.sunrise-sunset.org/json?lat=51.5074&lng=-0.1278&date=2026-12-25&formatted=0';
const SHA256_RE = /^[0-9a-f]{64}$/;
const EVENTS = ['sunrise', 'solar_noon', 'sunset'] as const;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`sunrisesunset-solar ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseSunriseSunset(jsonText: string): { total: null; entries: SunriseSunsetEvent[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('sunrisesunset-solar json invalid'); }
  const r = rec(root, 'root');
  if (r.status !== 'OK') throw new Error('sunrisesunset-solar status not OK');
  if (typeof r.tzid !== 'string' || r.tzid.length === 0) throw new Error('sunrisesunset-solar tzid invalid');
  const results = rec(r.results, 'results');
  if (!Number.isInteger(results.day_length) || (results.day_length as number) <= 0) throw new Error('sunrisesunset-solar day_length invalid');
  const entries: SunriseSunsetEvent[] = [];
  for (const event of EVENTS) {
    const time = results[event];
    if (typeof time !== 'string' || Number.isNaN(Date.parse(time))) throw new Error(`sunrisesunset-solar ${event} invalid`);
    entries.push({ event, time, dayLengthSeconds: results.day_length as number, status: 'OK', tzid: r.tzid });
  }
  return { total: null, entries };
}
export function verifySunriseSunsetCatalogDraft(d: SunriseSunsetCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'sunrisesunset-solar') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SUNRISESUNSET_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Sunrise-Sunset')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.event));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!(EVENTS as readonly string[]).includes(e.event)) errors.push(`event:${e.event}`);
    if (Number.isNaN(Date.parse(e.time))) errors.push(`time:${e.event}`);
    if (!Number.isInteger(e.dayLengthSeconds) || e.dayLengthSeconds <= 0) errors.push(`dayLengthSeconds:${e.event}`);
    if (e.status !== 'OK') errors.push(`status:${e.event}`);
    if (!e.tzid) errors.push(`tzid:${e.event}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
