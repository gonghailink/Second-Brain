// 意义引擎第四十七门 NOAA 航空天气 METAR 目录草案核（CMD254·liudi-real-s6bb-1225）
// 侦察真抓:aviationweather.gov 官方(NOAA Aviation Weather Center,无 key),
// /api/data/metar?ids=KJFK,KLAX,KORD&format=json;响应不回总数,
// totalResults=null 不垫数,非全部 METAR 站点。航空天气观测域,与第十六门
// NWS 警报、第四十五门 met.no 预报不同域。观测为抓取时刻快照。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface AwcMetarEntry {
  icaoId: string; name: string; reportTime: string; temp: number;
  dewp: number; wspd: number; fltCat: string; metarType: string;
}
export interface AwcMetarCatalogDraft {
  source: 'awc-metar'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: AwcMetarEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const AWC_METAR_ENDPOINT = 'https://aviationweather.gov/api/data/metar?ids=KJFK,KLAX,KORD&format=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ICAO_RE = /^[A-Z]{4}$/;
const FLT_CAT = new Set(['VFR', 'MVFR', 'IFR', 'LIFR']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`awc-metar ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`awc-metar ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`awc-metar ${w} invalid`);
  return v;
}
export function parseAwcMetar(jsonText: string, limit = 3): { total: null; entries: AwcMetarEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('awc-metar json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('awc-metar entries missing');
  const entries: AwcMetarEntry[] = [];
  for (const raw of root) {
    const it = rec(raw, 'entry');
    const icaoId = str(it.icaoId, 'icaoId');
    if (!ICAO_RE.test(icaoId)) throw new Error(`awc-metar icao id invalid: ${icaoId}`);
    const fltCat = str(it.fltCat, 'fltCat');
    if (!FLT_CAT.has(fltCat)) throw new Error(`awc-metar fltCat invalid: ${fltCat}`);
    const wspd = num(it.wspd, 'wspd');
    if (wspd < 0) throw new Error('awc-metar wspd invalid');
    if (entries.length < limit) entries.push({
      icaoId, name: str(it.name, 'name'), reportTime: str(it.reportTime, 'reportTime'),
      temp: num(it.temp, 'temp'), dewp: num(it.dewp, 'dewp'), wspd,
      fltCat, metarType: str(it.metarType, 'metarType'),
    });
  }
  return { total: null, entries };
}
export function verifyAwcMetarCatalogDraft(d: AwcMetarCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'awc-metar') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== AWC_METAR_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.icaoId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ICAO_RE.test(e.icaoId)) errors.push(`id:${e.icaoId}`);
    if (!FLT_CAT.has(e.fltCat) || !(e.wspd >= 0) || !Number.isFinite(e.temp) || !Number.isFinite(e.dewp)) errors.push(`fields:${e.icaoId}`);
    if (!e.name || !e.reportTime || !e.metarType) errors.push(`identity:${e.icaoId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
