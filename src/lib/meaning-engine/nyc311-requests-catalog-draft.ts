// 意义引擎第一百三十七门纽约市 311 服务请求目录草案核
// (CMD254·liudi-real-s2k3-1225)
// 侦察真抓:NYC Open Data 官方 Socrata API(无 key),
// /resource/erm2-nwe9.json?$limit=3&$order=created_date DESC;
// 列表接口未给总数,totalResults=null 诚实不垫数(311 服务
// 请求列表口径,样本前三条,非全部请求明细已明标)。市政
// 服务请求域,与加拿大/英国开放数据包目录、UK Police 不同域。
// 样本只收 uniqueKey/createdDate/agency/complaintType/
// status/borough,不收地址/邮编/街道/坐标明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:USGS 地震已有旧门未选、Open Brewery DB
// HTTP403、Art Institute of Chicago HTTP403,均未选不绕。
export interface Nyc311Entry {
  uniqueKey: string; createdDate: string; agency: string;
  complaintType: string; status: string; borough: string;
}
export interface Nyc311CatalogDraft {
  source: 'nyc311-requests'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: Nyc311Entry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NYC311_ENDPOINT =
  'https://data.cityofnewyork.us/resource/erm2-nwe9.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const KEY_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nyc311 ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nyc311 ${w} invalid`);
  return v;
}
export function parseNyc311(jsonText: string, limit = 3): { total: null; entries: Nyc311Entry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nyc311 json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('nyc311 list empty');
  const entries: Nyc311Entry[] = [];
  for (const item of root) {
    const e = rec(item, 'entry');
    const key = str(e.unique_key, 'unique_key');
    if (!KEY_RE.test(key)) throw new Error('nyc311 unique_key invalid');
    if (entries.length < limit) entries.push({
      uniqueKey: key,
      createdDate: str(e.created_date, 'created_date'),
      agency: str(e.agency, 'agency'),
      complaintType: str(e.complaint_type, 'complaint_type'),
      status: str(e.status, 'status'),
      borough: str(e.borough, 'borough'),
    });
  }
  return { total: null, entries };
}
export function verifyNyc311CatalogDraft(d: Nyc311CatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nyc311-requests') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NYC311_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.uniqueKey));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!KEY_RE.test(e.uniqueKey)) errors.push(`uniqueKey:${e.uniqueKey}`);
    if (!e.createdDate || !e.agency || !e.complaintType || !e.status || !e.borough) {
      errors.push(`field:${e.uniqueKey}`);
    }
    if ('incidentZip' in e || 'incident_zip' in e || 'streetName' in e ||
        'latitude' in e || 'longitude' in e || 'location' in e) {
      errors.push(`extra-detail:${e.uniqueKey}`);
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
