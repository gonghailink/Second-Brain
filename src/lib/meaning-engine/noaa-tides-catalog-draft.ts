// 意义引擎第二十门 NOAA CO-OPS 潮汐站目录草案核（CMD254·liudi-real-s1z-1225）
// 侦察真抓:api.tidesandcurrents.noaa.gov 官方(NOAA CO-OPS,无 key),
// stations.json?type=waterlevels,count=302 为水位站类型口径,非全部站型。
// 海洋潮汐域,与前十九门不同域。许可未核,商用不假设;
// 只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
// 诚实留痕:首选 Census ACS 现须 key(missing_key 页),data.gov CKAN 404,均弃门换路。
export interface NoaaTidesEntry {
  stationId: string; name: string; lat: number; lng: number;
  state: string; tidal: boolean;
}
export interface NoaaTidesCatalogDraft {
  source: 'noaa-tides'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NoaaTidesEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NOAA_TIDES_ENDPOINT = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const STATION_ID_RE = /^\d{7}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`noaa ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`noaa ${w} missing`);
  return v.trim();
}
export function parseNoaaTides(jsonText: string, limit = 3): { total: number; entries: NoaaTidesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('noaa json invalid'); }
  const r = rec(root, 'root');
  const total = r.count;
  if (!Number.isInteger(total) || (total as number) < 0) throw new Error('noaa count invalid');
  if (!Array.isArray(r.stations) || r.stations.length === 0) throw new Error('noaa stations missing');
  const seen = new Set<string>(); const entries: NoaaTidesEntry[] = [];
  for (const raw of r.stations.slice(0, limit)) {
    const s = rec(raw, 'stations[]');
    const stationId = str(s.id, 'id');
    if (!STATION_ID_RE.test(stationId)) throw new Error('noaa station id invalid');
    if (seen.has(stationId)) throw new Error(`noaa entry duplicate: ${stationId}`);
    seen.add(stationId);
    if (typeof s.lat !== 'number' || s.lat < -90 || s.lat > 90) throw new Error('noaa lat invalid');
    if (typeof s.lng !== 'number' || s.lng < -180 || s.lng > 180) throw new Error('noaa lng invalid');
    if (typeof s.tidal !== 'boolean') throw new Error('noaa tidal invalid');
    entries.push({ stationId, name: str(s.name, 'name'), lat: s.lat, lng: s.lng, state: str(s.state, 'state'), tidal: s.tidal });
  }
  return { total: total as number, entries };
}
export function verifyNoaaTidesCatalogDraft(d: NoaaTidesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'noaa-tides') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NOAA_TIDES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('waterlevels')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.stationId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!STATION_ID_RE.test(e.stationId)) errors.push(`stationId:${e.stationId}`);
    if (e.lat < -90 || e.lat > 90 || e.lng < -180 || e.lng > 180) errors.push(`coord:${e.stationId}`);
    if (!e.name || !e.state) errors.push(`identity:${e.stationId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
