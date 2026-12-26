// 意义引擎第四十五门 MET Norway Locationforecast 目录草案核（CMD254·liudi-real-s2aw-1225）
// 侦察真抓:api.met.no 官方 Weather API(Norwegian Meteorological Institute,无 key),
// /weatherapi/locationforecast/2.0/compact?lat=59.91&lon=10.75(Oslo);
// timeseries 共 84 时次为该坐标单点预报清单口径,非全部地点/全部气象数据。
// 点位天气预报域,与前四十四门(至 Wikimedia 阅读量;NWS 为美国预警)不同源不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface MetnoForecastEntry {
  time: string; airTemperature: number; windSpeed: number;
  relativeHumidity: number; symbolCode: string;
}
export interface MetnoLocationforecastCatalogDraft {
  source: 'metno-locationforecast'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: MetnoForecastEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const METNO_LOCATIONFORECAST_ENDPOINT = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=59.91&lon=10.75';
export const METNO_LOCATIONFORECAST_TOTAL = 84;
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`metno-locationforecast ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseMetnoLocationforecast(jsonText: string, limit = 3): { total: number; entries: MetnoForecastEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('metno-locationforecast json invalid'); }
  const o = rec(root, 'root');
  if (o.type !== 'Feature') throw new Error('metno-locationforecast type invalid');
  const geo = rec(o.geometry, 'geometry');
  const coords = geo.coordinates;
  if (!Array.isArray(coords) || coords[0] !== 10.75 || coords[1] !== 59.91) throw new Error('metno-locationforecast coordinates invalid');
  const props = rec(o.properties, 'properties');
  if (!Array.isArray(props.timeseries) || props.timeseries.length === 0) throw new Error('metno-locationforecast timeseries missing');
  const seen = new Set<string>(); const entries: MetnoForecastEntry[] = [];
  for (const raw of props.timeseries) {
    const it = rec(raw, 'timeseries[]');
    if (typeof it.time !== 'string' || it.time.length === 0) throw new Error('metno-locationforecast time invalid');
    if (seen.has(it.time)) throw new Error(`metno-locationforecast entry duplicate: ${it.time}`);
    seen.add(it.time);
    const data = rec(it.data, 'data');
    const details = rec(rec(data.instant, 'instant').details, 'details');
    const temp = details.air_temperature; const wind = details.wind_speed; const hum = details.relative_humidity;
    if (typeof temp !== 'number' || !Number.isFinite(temp)) throw new Error('metno-locationforecast air_temperature invalid');
    if (typeof wind !== 'number' || !(wind >= 0)) throw new Error('metno-locationforecast wind_speed invalid');
    if (typeof hum !== 'number' || hum < 0 || hum > 100) throw new Error('metno-locationforecast relative_humidity invalid');
    const next1 = data.next_1_hours === undefined ? undefined : rec(data.next_1_hours, 'next_1_hours');
    const symbol = next1 === undefined ? '' : rec(next1.summary, 'summary').symbol_code;
    if (entries.length < limit) {
      if (typeof symbol !== 'string' || symbol.length === 0) throw new Error('metno-locationforecast symbol_code invalid');
      entries.push({ time: it.time, airTemperature: temp, windSpeed: wind, relativeHumidity: hum, symbolCode: symbol });
    }
  }
  return { total: props.timeseries.length, entries };
}
export function verifyMetnoLocationforecastCatalogDraft(d: MetnoLocationforecastCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'metno-locationforecast') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== METNO_LOCATIONFORECAST_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== METNO_LOCATIONFORECAST_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('lat=59.91')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.time));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.time) errors.push('time');
    if (!Number.isFinite(e.airTemperature)) errors.push(`airTemperature:${e.time}`);
    if (!(e.windSpeed >= 0)) errors.push(`windSpeed:${e.time}`);
    if (e.relativeHumidity < 0 || e.relativeHumidity > 100) errors.push(`relativeHumidity:${e.time}`);
    if (!e.symbolCode) errors.push(`symbolCode:${e.time}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
