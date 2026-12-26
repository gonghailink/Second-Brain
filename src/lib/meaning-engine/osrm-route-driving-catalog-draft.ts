// 意义引擎第一百八十四门 OSRM 驾车路由
// 草案核(CMD254·liudi-real-s2m44-1225)
// 侦察真抓:OSRM 官方演示路由 API(无 key),
// route/v1/driving 柏林三点驾车路由查询;
// 接口未给总数字段 totalResults=null 不垫数,
// 样本为本次三点路由 waypoints 三条,非全球
// 路网全集。道路路由域,与既有 Nominatim
// 地理编码/OpenTopoData 高程/CityBikes 单车
// 网络不同源不同域,已查实盘 178 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 name/lng/lat,不收 hint/geometry/
// legs 明细;许可未核、商用不假设,送判/八维/
// 真读恒 pending。
export interface OsrmRouteDrivingEntry {
  name: string; lng: number; lat: number;
}
export interface OsrmRouteDrivingCatalogDraft {
  source: 'osrm-route-driving'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: OsrmRouteDrivingEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OSRM_ROUTE_DRIVING_ENDPOINT = 'https://router.project-osrm.org/route/v1/driving';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseOsrmRouteDriving(jsonText: string, limit = 3): { total: number | null; entries: OsrmRouteDrivingEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('osrm-route-driving json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('osrm-route-driving root invalid');
  const r = root as Record<string, unknown>;
  if (r.code !== 'Ok' || !Array.isArray(r.waypoints)) {
    throw new Error('osrm-route-driving data invalid');
  }
  const entries: OsrmRouteDrivingEntry[] = [];
  for (const item of r.waypoints) {
    if (!item || typeof item !== 'object') throw new Error('osrm-route-driving entry invalid');
    const e = item as Record<string, unknown>;
    const loc = e.location;
    if (typeof e.name !== 'string' || e.name.length === 0
      || !Array.isArray(loc) || loc.length !== 2
      || typeof loc[0] !== 'number' || loc[0] < -180 || loc[0] > 180
      || typeof loc[1] !== 'number' || loc[1] < -90 || loc[1] > 90) {
      throw new Error('osrm-route-driving field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, lng: loc[0], lat: loc[1] });
  }
  if (entries.length === 0) throw new Error('osrm-route-driving entries empty');
  return { total: null, entries };
}
export function verifyOsrmRouteDrivingCatalogDraft(d: OsrmRouteDrivingCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'osrm-route-driving') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OSRM_ROUTE_DRIVING_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('osrm')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.lng}|${e.lat}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || e.lng < -180 || e.lng > 180 || e.lat < -90 || e.lat > 90) errors.push(`field:${e.name}`);
    if ('hint' in e || 'location' in e) errors.push(`extra-detail:${e.name}`);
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
