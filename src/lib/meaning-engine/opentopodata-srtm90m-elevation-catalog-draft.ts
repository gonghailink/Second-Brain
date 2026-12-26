// 意义引擎第一百八十三门 OpenTopoData 高程
// 草案核(CMD254·liudi-real-s1m41-1225)
// 侦察真抓:OpenTopoData 官方 API(无 key),
// v1/srtm90m 三坐标点高程查询;totalResults=3
// 明标本次 locations 三点检索口径、非全球高程
// 全集,样本三条即本次返回全部。
// 地形高程域,与既有 Nominatim 地理编码/
// Zippopotam 邮编/Postcodes 等不同源不同域,
// 已查实盘 177 件草案避重,避重复门
// 96/138/139/143/145/172。
// 候选 OpenAlex 429 限流、ConceptNet 502、
// REST Countries 301、data.gov.au 503、
// WorldTimeAPI 空回复,均未绕未选。
// 样本只收 dataset/elevation/lat/lng;
// 许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface OpentopodataSrtm90mElevationEntry {
  dataset: string; elevation: number; lat: number; lng: number;
}
export interface OpentopodataSrtm90mElevationCatalogDraft {
  source: 'opentopodata-srtm90m-elevation'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: OpentopodataSrtm90mElevationEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENTOPODATA_SRTM90M_ELEVATION_ENDPOINT = 'https://api.opentopodata.org/v1/srtm90m';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseOpentopodataSrtm90mElevation(jsonText: string, limit = 3): { total: number | null; entries: OpentopodataSrtm90mElevationEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('opentopodata-srtm90m-elevation json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('opentopodata-srtm90m-elevation root invalid');
  const r = root as Record<string, unknown>;
  if (r.status !== 'OK' || !Array.isArray(r.results)) {
    throw new Error('opentopodata-srtm90m-elevation data invalid');
  }
  const entries: OpentopodataSrtm90mElevationEntry[] = [];
  for (const item of r.results) {
    if (!item || typeof item !== 'object') throw new Error('opentopodata-srtm90m-elevation entry invalid');
    const e = item as Record<string, unknown>;
    const loc = e.location as Record<string, unknown> | null;
    if (typeof e.dataset !== 'string' || e.dataset.length === 0
      || typeof e.elevation !== 'number' || !Number.isFinite(e.elevation)
      || !loc || typeof loc !== 'object'
      || typeof loc.lat !== 'number' || loc.lat < -90 || loc.lat > 90
      || typeof loc.lng !== 'number' || loc.lng < -180 || loc.lng > 180) {
      throw new Error('opentopodata-srtm90m-elevation field invalid');
    }
    if (entries.length < limit) entries.push({ dataset: e.dataset, elevation: e.elevation, lat: loc.lat, lng: loc.lng });
  }
  if (entries.length === 0) throw new Error('opentopodata-srtm90m-elevation entries empty');
  return { total: r.results.length, entries };
}
export function verifyOpentopodataSrtm90mElevationCatalogDraft(d: OpentopodataSrtm90mElevationCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'opentopodata-srtm90m-elevation') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENTOPODATA_SRTM90M_ELEVATION_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 3) errors.push('totalResults');
  if (!d.totalResultsScope.includes('srtm90m')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.lat}|${e.lng}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (e.dataset !== 'srtm90m' || !Number.isFinite(e.elevation)
      || e.lat < -90 || e.lat > 90 || e.lng < -180 || e.lng > 180) errors.push(`field:${e.lat},${e.lng}`);
    if ('location' in e) errors.push(`extra-detail:${e.lat},${e.lng}`);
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
