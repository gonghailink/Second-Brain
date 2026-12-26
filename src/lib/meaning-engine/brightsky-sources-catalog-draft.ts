// 意义引擎第二百零四门 Bright Sky
// DWD 气象站源目录草案核
// (CMD254·liudi-real-s2m71-1225)
// 侦察真抓:Bright Sky(无 key),
// 柏林坐标 lat=52.52 lon=13.405
// 查询 sources;接口未给总数字段,
// totalResults=null 不垫数,实查
// 数组长 251 为抓取口径非稳定全集,
// 样本前三非全部明细。气象站源
// 目录域,与既有 nws-alerts、
// metno-locationforecast、
// hko-rainfall、jma-forecast、
// openmeteo-geocoding、awc-metar、
// datagovsg-air-temperature 等
// 不同源,已查实盘 198 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 id/dwdStationId/
// stationName,不收 lat/lon/height/
// distance/observation_type 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface BrightskySourcesEntry {
  id: number; dwdStationId: string; stationName: string;
}
export interface BrightskySourcesCatalogDraft {
  source: 'brightsky-sources'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: BrightskySourcesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const BRIGHTSKY_SOURCES_ENDPOINT = 'https://api.brightsky.dev/sources?lat=52.52&lon=13.405';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseBrightskySources(payload: unknown, limit = 3): { total: number | null; entries: BrightskySourcesEntry[] } {
  const sources = (payload as Record<string, unknown>)?.sources;
  if (!Array.isArray(sources) || sources.length === 0) throw new Error('brightsky-sources entries empty');
  const entries: BrightskySourcesEntry[] = [];
  for (const item of sources) {
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'number' || typeof e.dwd_station_id !== 'string' || !e.dwd_station_id || typeof e.station_name !== 'string' || !e.station_name) {
      throw new Error('brightsky-sources field invalid');
    }
    if (entries.length < limit) entries.push({ id: e.id, dwdStationId: e.dwd_station_id, stationName: e.station_name });
    else break;
  }
  if (entries.length === 0) throw new Error('brightsky-sources entries empty');
  return { total: null, entries };
}
export function verifyBrightskySourcesCatalogDraft(d: BrightskySourcesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'brightsky-sources') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== BRIGHTSKY_SOURCES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('251')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (typeof e.id !== 'number' || !e.dwdStationId || !e.stationName) errors.push(`field:${e.id}`);
    if ('lat' in e || 'lon' in e || 'height' in e || 'distance' in e || 'observation_type' in e) errors.push(`extra-detail:${e.id}`);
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
