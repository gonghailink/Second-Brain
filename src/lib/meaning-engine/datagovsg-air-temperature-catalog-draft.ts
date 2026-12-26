// 意义引擎第一百七十七门 data.gov.sg 新加坡气温
// 草案核(CMD254·liudi-real-s1m33-1225)
// 侦察真抓:新加坡政府 data.gov.sg 官方开放 API
// (无 key),real-time air-temperature;接口未给
// 总数字段 totalResults=null 不垫数,本次实查
// 18 站、样本前三非全部明细。
// 新加坡官方实时气象域,与既有 HKO 雨量/met.no
// 预报/NWS 警报/AWC METAR 不同源,已查实盘 171 件
// 草案避重,避重复门 96/138/139/143/145/172。
// 候选 StackExchange 节流 400、Census 302、
// Open Notify 空回、OpenCitations 301、Jikan 空回、
// TheSportsDB 403、OpenAlex 429,均未绕。
// 样本只收 stationId/stationName/value,不收
// 经纬度/deviceId 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface DatagovsgAirTemperatureEntry {
  stationId: string; stationName: string; value: number;
}
export interface DatagovsgAirTemperatureCatalogDraft {
  source: 'datagovsg-air-temperature'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DatagovsgAirTemperatureEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DATAGOVSG_AIR_TEMPERATURE_ENDPOINT = 'https://api-open.data.gov.sg/v2/real-time/api/air-temperature';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDatagovsgAirTemperature(jsonText: string, limit = 3): { total: number | null; entries: DatagovsgAirTemperatureEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('datagovsg-air-temperature json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('datagovsg-air-temperature root invalid');
  const r = root as Record<string, unknown>;
  const data = r.data as Record<string, unknown> | undefined;
  if (r.code !== 0 || !data || typeof data !== 'object'
    || !Array.isArray(data.stations) || !Array.isArray(data.readings)) {
    throw new Error('datagovsg-air-temperature data invalid');
  }
  const names = new Map<string, string>();
  for (const item of data.stations) {
    if (!item || typeof item !== 'object') throw new Error('datagovsg-air-temperature station invalid');
    const s = item as Record<string, unknown>;
    if (typeof s.id !== 'string' || !s.id || typeof s.name !== 'string' || !s.name) {
      throw new Error('datagovsg-air-temperature station field invalid');
    }
    names.set(s.id, s.name);
  }
  const first = data.readings[0] as Record<string, unknown> | undefined;
  if (!first || typeof first !== 'object' || !Array.isArray(first.data)) {
    throw new Error('datagovsg-air-temperature readings invalid');
  }
  const entries: DatagovsgAirTemperatureEntry[] = [];
  for (const item of first.data) {
    if (!item || typeof item !== 'object') throw new Error('datagovsg-air-temperature reading invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.stationId !== 'string' || !names.has(e.stationId)
      || typeof e.value !== 'number' || !Number.isFinite(e.value)) {
      throw new Error('datagovsg-air-temperature reading field invalid');
    }
    if (entries.length < limit) {
      entries.push({ stationId: e.stationId, stationName: names.get(e.stationId) as string, value: e.value });
    }
  }
  return { total: null, entries };
}
export function verifyDatagovsgAirTemperatureCatalogDraft(d: DatagovsgAirTemperatureCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'datagovsg-air-temperature') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DATAGOVSG_AIR_TEMPERATURE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('18')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.stationId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.stationId || !e.stationName || typeof e.value !== 'number') errors.push(`field:${e.stationId}`);
    if ('location' in e || 'deviceId' in e || 'latitude' in e || 'longitude' in e) errors.push(`extra-detail:${e.stationId}`);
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
