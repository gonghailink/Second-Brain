// 意义引擎第一百一十六门 Open-Meteo 地理编码检索目录草案核
// (CMD254·liudi-real-s2h6-1225)
// 侦察真抓:Open-Meteo Geocoding API(无 key),name=Berlin&count=3;
// 接口未给总数,totalResults=null 诚实不垫数,样本为返回三条。
// 地名地理编码域,与 MET Norway 天气预报、OSM Nominatim 检索、
// CityBikes 网络不同域。
// 样本只收 id/name/country/featureCode/timezone/population,
// 不收 latitude/longitude 精确坐标/postcodes/admin 层级;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:RubyGems search 探针 HTTP200 未选、
// Homebrew formulae 探针 HTTP200 未选、Agify 探针 HTTP200 未选,均未绕。
export interface OpenMeteoGeocodingEntry {
  id: number; name: string; country: string; featureCode: string;
  timezone: string; population: number;
}
export interface OpenMeteoGeocodingCatalogDraft {
  source: 'openmeteo-geocoding'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: OpenMeteoGeocodingEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENMETEO_GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search?name=Berlin&count=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`openmeteo-geocoding ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseOpenMeteoGeocoding(jsonText: string, limit = 3): { total: null; entries: OpenMeteoGeocodingEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('openmeteo-geocoding json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('openmeteo-geocoding results missing');
  const entries: OpenMeteoGeocodingEntry[] = [];
  for (const raw of r.results) {
    const c = rec(raw, 'result');
    if (!Number.isInteger(c.id) || (c.id as number) <= 0) throw new Error('openmeteo-geocoding id invalid');
    for (const k of ['name', 'country', 'feature_code', 'timezone'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`openmeteo-geocoding ${k} invalid`);
    }
    if (!Number.isInteger(c.population) || (c.population as number) < 0) throw new Error('openmeteo-geocoding population invalid');
    if (entries.length < limit) entries.push({
      id: c.id as number, name: c.name as string, country: c.country as string,
      featureCode: c.feature_code as string, timezone: c.timezone as string,
      population: c.population as number,
    });
  }
  return { total: null, entries };
}
export function verifyOpenMeteoGeocodingCatalogDraft(d: OpenMeteoGeocodingCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openmeteo-geocoding') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENMETEO_GEOCODING_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Open-Meteo')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.country) errors.push(`country:${e.id}`);
    if (!e.featureCode) errors.push(`featureCode:${e.id}`);
    if (!e.timezone) errors.push(`timezone:${e.id}`);
    if (!Number.isInteger(e.population) || e.population < 0) errors.push(`population:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
