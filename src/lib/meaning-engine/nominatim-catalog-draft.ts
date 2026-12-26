// 意义引擎第三十五门 OpenStreetMap Nominatim 地理编码目录草案核（CMD254·liudi-real-s1ap-1225）
// 侦察真抓:nominatim.openstreetmap.org 官方(OSMF Nominatim,无 key),search?q=Paris;
// limit=3 截断、响应不回匹配总数,totalResults=null 不垫数,非全部 OSM 地点/全部匹配。
// 地理编码/地图地点域,与前三十四门(至 NVD CVE 漏洞)不同域。
// 只做真样本解析+草案卡校验,许可未核(样本 licence 字段仅源内 ODbL 字样)、商用不假设,
// 送判/八维/真读恒 pending。
export interface NominatimEntry {
  placeId: number; osmType: string; osmId: number; name: string;
  displayName: string; category: string; type: string; lat: string; lon: string;
}
export interface NominatimCatalogDraft {
  source: 'nominatim'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: NominatimEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search?q=Paris&format=jsonv2&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const OSM_TYPES = new Set(['node', 'way', 'relation']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nominatim ${w} not object`);
  return v as Record<string, unknown>;
}
function coord(v: unknown, min: number, max: number, w: string): string {
  if (typeof v !== 'string') throw new Error(`nominatim ${w} not string`);
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`nominatim ${w} out of range`);
  return v;
}
export function parseNominatim(jsonText: string, limit = 3): { total: null; entries: NominatimEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nominatim json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('nominatim results missing');
  const seen = new Set<number>(); const entries: NominatimEntry[] = [];
  for (const raw of root) {
    const p = rec(raw, 'results[]');
    if (typeof p.place_id !== 'number' || !Number.isInteger(p.place_id) || p.place_id <= 0) throw new Error('nominatim place_id invalid');
    if (seen.has(p.place_id)) throw new Error(`nominatim entry duplicate: ${p.place_id}`);
    seen.add(p.place_id);
    if (typeof p.osm_type !== 'string' || !OSM_TYPES.has(p.osm_type)) throw new Error('nominatim osm_type invalid');
    if (typeof p.osm_id !== 'number' || !Number.isInteger(p.osm_id) || p.osm_id <= 0) throw new Error('nominatim osm_id invalid');
    if (typeof p.name !== 'string' || p.name.length === 0) throw new Error('nominatim name missing');
    if (typeof p.display_name !== 'string' || p.display_name.length === 0) throw new Error('nominatim display_name missing');
    if (typeof p.category !== 'string' || p.category.length === 0) throw new Error('nominatim category missing');
    if (typeof p.type !== 'string' || p.type.length === 0) throw new Error('nominatim type missing');
    if (entries.length < limit) entries.push({
      placeId: p.place_id, osmType: p.osm_type, osmId: p.osm_id, name: p.name,
      displayName: p.display_name, category: p.category, type: p.type,
      lat: coord(p.lat, -90, 90, 'lat'), lon: coord(p.lon, -180, 180, 'lon'),
    });
  }
  return { total: null, entries };
}
export function verifyNominatimCatalogDraft(d: NominatimCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nominatim') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NOMINATIM_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.placeId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!OSM_TYPES.has(e.osmType)) errors.push(`osmType:${e.placeId}`);
    if (!e.name || !e.displayName) errors.push(`name:${e.placeId}`);
    const lat = Number(e.lat); const lon = Number(e.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.push(`lat:${e.placeId}`);
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) errors.push(`lon:${e.placeId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
