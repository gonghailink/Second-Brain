// 意义引擎第一百四十三门 USGS 地震事件目录草案核
// (CMD254·liudi-real-s1k7-1225)
// 侦察真抓:USGS 官方 FDSN Event API(无 key),
// /fdsnws/event/1/query?format=geojson&limit=3&orderby=time;
// metadata 无 count 字段,totalResults=null 不垫数,样本前三条
// 非全部事件明细已明标。地球物理地震域,与既有各门不同源
// (避重含 Crossref 第138门、EuropePMC 第139/3门)。
// 样本只收 id/mag/magType/place/timeMs/tsunami/type,不收
// 坐标/detail/felt 明细;许可未核、商用不假设,送判/八维/
// 真读恒 pending,不绕、不取钥匙。
export interface UsgsEarthquakeEntry {
  id: string; mag: number | null; magType: string | null;
  place: string; timeMs: number; tsunami: number; type: string;
}
export interface UsgsEarthquakesCatalogDraft {
  source: 'usgs-earthquakes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: UsgsEarthquakeEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const USGS_EARTHQUAKES_ENDPOINT =
  'https://earthquake.usgs.gov/fdsnws/event/1/query';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v))
    throw new Error(`usgs ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0)
    throw new Error(`usgs ${w} invalid`);
  return v;
}
export function parseUsgsEarthquakes(
  jsonText: string, limit = 3,
): { total: number | null; entries: UsgsEarthquakeEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); }
  catch { throw new Error('usgs json invalid'); }
  const features = rec(root, 'root').features;
  if (!Array.isArray(features) || features.length === 0)
    throw new Error('usgs features empty');
  const entries: UsgsEarthquakeEntry[] = [];
  for (const f of features) {
    const feat = rec(f, 'feature');
    const p = rec(feat.properties, 'properties');
    const mag = typeof p.mag === 'number' ? p.mag : null;
    const timeMs = p.time;
    if (typeof timeMs !== 'number' || !Number.isInteger(timeMs))
      throw new Error('usgs time invalid');
    if (entries.length < limit) entries.push({
      id: str(feat.id, 'id'),
      mag,
      magType: typeof p.magType === 'string' ? p.magType : null,
      place: str(p.place, 'place'),
      timeMs,
      tsunami: typeof p.tsunami === 'number' ? p.tsunami : 0,
      type: str(p.type, 'type'),
    });
  }
  return { total: null, entries };
}
export function verifyUsgsEarthquakesCatalogDraft(
  d: UsgsEarthquakesCatalogDraft,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'usgs-earthquakes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== USGS_EARTHQUAKES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no-count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0)
    errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.place || !e.type) errors.push(`field:${e.id}`);
    if (!Number.isInteger(e.timeMs) || e.timeMs <= 0)
      errors.push(`time:${e.id}`);
    if (e.tsunami !== 0 && e.tsunami !== 1) errors.push(`tsunami:${e.id}`);
    if ('coordinates' in e || 'detail' in e || 'felt' in e)
      errors.push(`extra-detail:${e.id}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false)
    errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' ||
      d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
