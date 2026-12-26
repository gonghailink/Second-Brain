// 意义引擎第二十六门 NHTSA vPIC 目录草案核（CMD254·liudi-real-s2ac-1225）
// 侦察真抓:vpic.nhtsa.dot.gov 官方(NHTSA 美国国家公路交通安全管理局,无 key),
// /api/vehicles/GetMakesForVehicleType/car?format=json;
// 总数 Count=195,口径为 Vehicle Type: car 乘用车品牌,
// 非全部车辆品牌/车型。交通车辆品牌域,与前二十五门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface NhtsaVpicEntry {
  makeId: number; makeName: string; vehicleTypeId: number; vehicleTypeName: string;
}
export interface NhtsaVpicCatalogDraft {
  source: 'nhtsa-vpic'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NhtsaVpicEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NHTSA_VPIC_ENDPOINT =
  'https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car?format=json';
export const NHTSA_VPIC_TOTAL = 195;
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nhtsa-vpic ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nhtsa-vpic ${w} invalid`);
  return v;
}
export function parseNhtsaVpic(jsonText: string, limit = 3): { entries: NhtsaVpicEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nhtsa-vpic json invalid'); }
  const r = rec(root, 'root');
  if (r.Count !== NHTSA_VPIC_TOTAL) throw new Error('nhtsa-vpic Count mismatch');
  if (r.SearchCriteria !== 'Vehicle Type: car') throw new Error('nhtsa-vpic SearchCriteria mismatch');
  const results = r.Results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('nhtsa-vpic Results missing');
  const seen = new Set<number>(); const entries: NhtsaVpicEntry[] = [];
  for (const raw of results.slice(0, limit)) {
    const p = rec(raw, 'Results[]');
    const makeId = p.MakeId;
    if (typeof makeId !== 'number' || !Number.isInteger(makeId) || makeId <= 0) throw new Error('nhtsa-vpic MakeId invalid');
    if (seen.has(makeId)) throw new Error(`nhtsa-vpic entry duplicate: ${makeId}`);
    seen.add(makeId);
    if (p.VehicleTypeId !== 2 || p.VehicleTypeName !== 'Passenger Car') throw new Error('nhtsa-vpic vehicle type mismatch');
    entries.push({
      makeId,
      makeName: str(p.MakeName, 'MakeName'),
      vehicleTypeId: 2,
      vehicleTypeName: 'Passenger Car',
    });
  }
  return { entries };
}
export function verifyNhtsaVpicCatalogDraft(d: NhtsaVpicCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nhtsa-vpic') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NHTSA_VPIC_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== NHTSA_VPIC_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Vehicle Type: car')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.makeId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.makeId) || e.makeId <= 0) errors.push(`makeId:${e.makeId}`);
    if (!e.makeName) errors.push(`makeName:${e.makeId}`);
    if (e.vehicleTypeId !== 2 || e.vehicleTypeName !== 'Passenger Car') errors.push(`vehicleType:${e.makeId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
