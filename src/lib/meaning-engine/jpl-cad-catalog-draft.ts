// 意义引擎第七十门 NASA/JPL 小行星近距离接近目录草案核（CMD254·liudi-real-s1c3-1225）
// 侦察真抓:NASA/JPL SBDB Close Approach Data 官方 API(无 key),cad.api?limit=3;
// total 31 为默认查询窗近距离接近记录口径,样本为前三条,非全部接近明细。
// 小行星近距离接近域,与 NASA 图片、NOAA 潮汐、MET Norway 天气不同域。
// 样本只收 designation/orbitId/closeApproachDate/distanceAu/velocityRelKmS/
// absoluteMagnitudeH,不收轨道不确定度明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选留痕:V&A Museum 探针 HTTP 200 未选
// (博物馆域近 Cleveland Museum),Frankfurter 探针 HTTP 301,留痕不绕、不取钥匙。
export interface JplCadEntry {
  designation: string; orbitId: string; closeApproachDate: string;
  distanceAu: number; velocityRelKmS: number; absoluteMagnitudeH: number | null;
}
export interface JplCadCatalogDraft {
  source: 'jpl-cad'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: JplCadEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const JPL_CAD_ENDPOINT = 'https://ssd-api.jpl.nasa.gov/cad.api?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DES_RE = /^[0-9]{4} [A-Z]{1,2}[0-9]*$/;
const DATE_RE = /^[0-9]{4}-[A-Z][a-z]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`jpl-cad ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`jpl-cad ${w} invalid`);
  return n;
}
export function parseJplCad(jsonText: string, limit = 3): { total: number; entries: JplCadEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('jpl-cad json invalid'); }
  const r = rec(root, 'root');
  const total = r.total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('jpl-cad total invalid');
  const fields = r.fields;
  if (!Array.isArray(fields)) throw new Error('jpl-cad fields missing');
  const idx = (name: string): number => {
    const i = fields.indexOf(name);
    if (i < 0) throw new Error(`jpl-cad field missing: ${name}`);
    return i;
  };
  const rows = r.data;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('jpl-cad entries missing');
  const entries: JplCadEntry[] = [];
  for (const raw of rows) {
    if (!Array.isArray(raw)) throw new Error('jpl-cad row not array');
    const designation = raw[idx('des')];
    if (typeof designation !== 'string' || !DES_RE.test(designation)) throw new Error(`jpl-cad designation invalid: ${String(designation)}`);
    const closeApproachDate = raw[idx('cd')];
    if (typeof closeApproachDate !== 'string' || !DATE_RE.test(closeApproachDate)) throw new Error(`jpl-cad date invalid: ${designation}`);
    const orbitId = raw[idx('orbit_id')];
    if (typeof orbitId !== 'string' || orbitId.length === 0) throw new Error(`jpl-cad orbit_id invalid: ${designation}`);
    const h = raw[idx('h')];
    if (entries.length < limit) entries.push({
      designation, orbitId, closeApproachDate,
      distanceAu: num(raw[idx('dist')], 'dist'),
      velocityRelKmS: num(raw[idx('v_rel')], 'v_rel'),
      absoluteMagnitudeH: h === null || h === undefined ? null : num(h, 'h'),
    });
  }
  return { total, entries };
}
export function verifyJplCadCatalogDraft(d: JplCadCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'jpl-cad') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== JPL_CAD_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('cad.api?limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.designation));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DES_RE.test(e.designation)) errors.push(`designation:${e.designation}`);
    if (!e.orbitId) errors.push(`orbitId:${e.designation}`);
    if (!DATE_RE.test(e.closeApproachDate)) errors.push(`date:${e.designation}`);
    if (!(e.distanceAu > 0)) errors.push(`distanceAu:${e.designation}`);
    if (!(e.velocityRelKmS > 0)) errors.push(`velocityRelKmS:${e.designation}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
