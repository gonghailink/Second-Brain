// 意义引擎第一百三十门 CelesTrak 空间站轨道根数目录草案核
// (CMD254·liudi-real-s3i8-1225)
// 侦察真抓:CelesTrak GP API(无 key),/NORAD/elements/gp.php
// ?GROUP=stations&FORMAT=json;totalResults=17 为 stations 组
// 返回数组长度口径,样本前三条,非全部在轨物体明细,已明标。
// 卫星轨道根数域,与 OpenSky 航空状态、NASA/JPL 小行星、
// SWPC 空间天气不同域。样本只收 objectName/objectId/
// noradCatId/epoch/meanMotion/eccentricity/inclination,不收
// RA_OF_ASC_NODE/ARG_OF_PERICENTER/MEAN_ANOMALY/BSTAR 等
// 完整根数明细;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。
export interface CelestrakStationsEntry {
  objectName: string; objectId: string; noradCatId: number; epoch: string;
  meanMotion: number; eccentricity: number; inclination: number;
}
export interface CelestrakStationsCatalogDraft {
  source: 'celestrak-stations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: CelestrakStationsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CELESTRAK_STATIONS_ENDPOINT =
  'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const OBJECT_ID_RE = /^\d{4}-\d{3}[A-Z]{1,3}$/;
const EPOCH_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`celestrak-stations ${w} not object`);
  return v as Record<string, unknown>;
}
function posNum(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new Error(`celestrak-stations ${w} invalid`);
  return v;
}
export function parseCelestrakStations(jsonText: string, limit = 3): { total: number; entries: CelestrakStationsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('celestrak-stations json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('celestrak-stations array empty');
  const entries: CelestrakStationsEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'entry');
    const objectName = e.OBJECT_NAME;
    const objectId = e.OBJECT_ID;
    const epoch = e.EPOCH;
    if (typeof objectName !== 'string' || objectName.length === 0) throw new Error('celestrak-stations OBJECT_NAME invalid');
    if (typeof objectId !== 'string' || !OBJECT_ID_RE.test(objectId)) throw new Error('celestrak-stations OBJECT_ID invalid');
    if (!Number.isInteger(e.NORAD_CAT_ID) || (e.NORAD_CAT_ID as number) <= 0) throw new Error('celestrak-stations NORAD_CAT_ID invalid');
    if (typeof epoch !== 'string' || !EPOCH_RE.test(epoch)) throw new Error('celestrak-stations EPOCH invalid');
    const eccentricity = e.ECCENTRICITY;
    if (typeof eccentricity !== 'number' || !Number.isFinite(eccentricity) || eccentricity < 0 || eccentricity >= 1) {
      throw new Error('celestrak-stations ECCENTRICITY invalid');
    }
    if (entries.length < limit) entries.push({
      objectName,
      objectId,
      noradCatId: e.NORAD_CAT_ID as number,
      epoch,
      meanMotion: posNum(e.MEAN_MOTION, 'MEAN_MOTION'),
      eccentricity,
      inclination: posNum(e.INCLINATION, 'INCLINATION'),
    });
  }
  return { total: root.length, entries };
}
export function verifyCelestrakStationsCatalogDraft(d: CelestrakStationsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'celestrak-stations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CELESTRAK_STATIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (typeof d.totalResults !== 'number' || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('stations')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.noradCatId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.objectName) errors.push(`objectName:${e.noradCatId}`);
    if (!OBJECT_ID_RE.test(e.objectId)) errors.push(`objectId:${e.noradCatId}`);
    if (!Number.isInteger(e.noradCatId) || e.noradCatId <= 0) errors.push(`noradCatId:${e.noradCatId}`);
    if (!EPOCH_RE.test(e.epoch)) errors.push(`epoch:${e.noradCatId}`);
    if (!Number.isFinite(e.meanMotion) || e.meanMotion <= 0) errors.push(`meanMotion:${e.noradCatId}`);
    if (!Number.isFinite(e.eccentricity) || e.eccentricity < 0 || e.eccentricity >= 1) errors.push(`eccentricity:${e.noradCatId}`);
    if (!Number.isFinite(e.inclination) || e.inclination <= 0 || e.inclination > 180) errors.push(`inclination:${e.noradCatId}`);
    if ('RA_OF_ASC_NODE' in e || 'ARG_OF_PERICENTER' in e || 'MEAN_ANOMALY' in e || 'BSTAR' in e) {
      errors.push(`extra-detail:${e.noradCatId}`);
    }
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
