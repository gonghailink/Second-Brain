// 意义引擎第九十四门 Jolpica F1 车手目录草案核（CMD254·liudi-real-s1e7-1225）
// 侦察真抓:api.jolpi.ca 官方 Ergast 兼容 F1 API(无 key),2026 赛季
// drivers 清单 limit=3;total 37 为 2026 赛季车手清单口径,样本为
// 清单前三条,非全部 F1 历史车手明细。F1 赛车车手域,与 MLB 球队、
// Deezer 音乐检索、CityBikes 单车网络不同域。样本只收 driverId/code/
// nationality/permanentNumber,姓名/出生日期/url 不收;许可未核、商用
// 不假设,送判/八维/真读恒 pending。候选留痕:TVmaze search/shows
// 探针 HTTP 200 未选,不绕、不取钥匙。
export interface JolpicaF1DriverEntry {
  driverId: string; code: string; nationality: string;
  permanentNumber: string;
}
export interface JolpicaF1DriversCatalogDraft {
  source: 'jolpica-f1-drivers'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: JolpicaF1DriverEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const JOLPICA_F1_DRIVERS_ENDPOINT = 'https://api.jolpi.ca/ergast/f1/2026/drivers.json?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DRIVER_ID_RE = /^[a-z0-9_]+$/;
const CODE_RE = /^[A-Z]{3}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`jolpica-f1-drivers ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseJolpicaF1Drivers(jsonText: string, limit = 3): { total: number; entries: JolpicaF1DriverEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('jolpica-f1-drivers json invalid'); }
  const mr = rec(rec(root, 'root').MRData, 'MRData');
  const total = Number(mr.total);
  if (!Number.isInteger(total) || total <= 0) throw new Error('jolpica-f1-drivers total invalid');
  const rows = rec(mr.DriverTable, 'DriverTable').Drivers;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('jolpica-f1-drivers Drivers missing');
  const entries: JolpicaF1DriverEntry[] = [];
  for (const raw of rows) {
    const h = rec(raw, 'driver');
    if (typeof h.driverId !== 'string' || !DRIVER_ID_RE.test(h.driverId)) throw new Error('jolpica-f1-drivers driverId invalid');
    if (typeof h.code !== 'string' || !CODE_RE.test(h.code)) throw new Error('jolpica-f1-drivers code invalid');
    if (typeof h.nationality !== 'string' || h.nationality.length === 0) throw new Error('jolpica-f1-drivers nationality invalid');
    if (typeof h.permanentNumber !== 'string' || !/^\d+$/.test(h.permanentNumber)) throw new Error('jolpica-f1-drivers permanentNumber invalid');
    if (entries.length < limit) entries.push({ driverId: h.driverId, code: h.code, nationality: h.nationality, permanentNumber: h.permanentNumber });
  }
  return { total, entries };
}
export function verifyJolpicaF1DriversCatalogDraft(d: JolpicaF1DriversCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'jolpica-f1-drivers') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== JOLPICA_F1_DRIVERS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('2026')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.driverId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DRIVER_ID_RE.test(e.driverId)) errors.push(`driverId:${e.driverId}`);
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.driverId}`);
    if (!e.nationality) errors.push(`nationality:${e.driverId}`);
    if (!/^\d+$/.test(e.permanentNumber)) errors.push(`permanentNumber:${e.driverId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
