// 意义引擎第一百八十门 GeoNet 新西兰地震
// 草案核(CMD254·liudi-real-s1m37-1225)
// 侦察真抓:GeoNet(GNS Science)官方 API
// (无 key),quake?MMI=4;接口未给总数字段
// totalResults=null 不垫数,本次实查
// features 100 条,样本前三非全部明细。
// 新西兰地震域,与既有 USGS 地震(143 重复门)/
// GVP 火山/EONET 等不同源,已查实盘草案避重,
// 避重复门 96/138/139/143/145/172。
// 候选 Statbank.dk 空回复、data.gov.my 301,
// 均未绕;openSenseMap 200 留候选未取。
// 样本只收 publicID/time/magnitude/mmi/
// locality,不收 geometry/depth/quality 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface GeonetQuakesEntry {
  publicID: string; time: string; magnitude: number; mmi: number; locality: string;
}
export interface GeonetQuakesCatalogDraft {
  source: 'geonet-quakes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: GeonetQuakesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GEONET_QUAKES_ENDPOINT = 'https://api.geonet.org.nz/quake';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseGeonetQuakes(jsonText: string, limit = 3): { total: number | null; entries: GeonetQuakesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('geonet-quakes json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('geonet-quakes root invalid');
  const r = root as Record<string, unknown>;
  if (!Array.isArray(r.features)) {
    throw new Error('geonet-quakes data invalid');
  }
  const entries: GeonetQuakesEntry[] = [];
  for (const item of r.features) {
    if (!item || typeof item !== 'object') throw new Error('geonet-quakes entry invalid');
    const p = (item as Record<string, unknown>).properties;
    if (!p || typeof p !== 'object') throw new Error('geonet-quakes entry invalid');
    const e = p as Record<string, unknown>;
    if (typeof e.publicID !== 'string' || e.publicID.length === 0
      || typeof e.time !== 'string' || e.time.length === 0
      || typeof e.magnitude !== 'number' || !Number.isFinite(e.magnitude)
      || typeof e.mmi !== 'number' || !Number.isInteger(e.mmi)
      || typeof e.locality !== 'string' || e.locality.length === 0) {
      throw new Error('geonet-quakes field invalid');
    }
    if (entries.length < limit) {
      entries.push({ publicID: e.publicID, time: e.time, magnitude: e.magnitude, mmi: e.mmi, locality: e.locality });
    }
  }
  if (entries.length === 0) throw new Error('geonet-quakes entries empty');
  return { total: null, entries };
}
export function verifyGeonetQuakesCatalogDraft(d: GeonetQuakesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'geonet-quakes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GEONET_QUAKES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('MMI=4')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.publicID));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.publicID || !e.time || !Number.isFinite(e.magnitude) || !Number.isInteger(e.mmi) || !e.locality) errors.push(`field:${e.publicID}`);
    if ('geometry' in e || 'depth' in e || 'quality' in e) errors.push(`extra-detail:${e.publicID}`);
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
