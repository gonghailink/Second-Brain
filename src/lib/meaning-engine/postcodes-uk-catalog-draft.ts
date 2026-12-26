// 意义引擎第一百四十二门 Postcodes.io 英国邮编目录草案核
// (CMD254·liudi-real-s6k5-1225)
// 侦察真抓:Postcodes.io 公开 REST API(无 key),/postcodes?q=SW1A;
// 接口未给总数,totalResults=null 不垫数,样本前三条,非全部邮编
// 明细已明标。英国邮编行政区划域,与 Zippopotam 邮编/Nominatim
// 地理编码不同源。样本只收 postcode/country/region/adminDistrict/
// outcode/incode,不收经纬度/坐标/选区明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。候选留痕:OpenAlex
// HTTP429 限流未选不取钥匙、REST Countries v3.1 已弃用未选、
// Semantic Scholar HTTP429 未选、OpenBreweryDB/Art Institute
// HTTP403 未选不绕、data.gov.au HTTP503 未选。
export interface PostcodesEntry {
  postcode: string; country: string; region: string | null;
  adminDistrict: string | null; outcode: string; incode: string;
}
export interface PostcodesCatalogDraft {
  source: 'postcodes-uk'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: PostcodesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const POSTCODES_ENDPOINT = 'https://api.postcodes.io/postcodes';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`postcodes ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`postcodes ${w} invalid`);
  return v;
}
function strOrNull(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}
export function parsePostcodes(jsonText: string, limit = 3): { total: number | null; entries: PostcodesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('postcodes json invalid'); }
  const r = rec(root, 'root');
  if (r.status !== 200) throw new Error('postcodes status invalid');
  const result = r.result;
  if (!Array.isArray(result) || result.length === 0) throw new Error('postcodes result empty');
  const entries: PostcodesEntry[] = [];
  for (const item of result) {
    const e = rec(item, 'item');
    if (entries.length < limit) entries.push({
      postcode: str(e.postcode, 'postcode'),
      country: str(e.country, 'country'),
      region: strOrNull(e.region),
      adminDistrict: strOrNull(e.admin_district),
      outcode: str(e.outcode, 'outcode'),
      incode: str(e.incode, 'incode'),
    });
  }
  return { total: null, entries };
}
export function verifyPostcodesCatalogDraft(d: PostcodesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'postcodes-uk') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== POSTCODES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.postcode));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.postcode || !e.country || !e.outcode || !e.incode) errors.push(`field:${e.postcode}`);
    if ('latitude' in e || 'longitude' in e || 'eastings' in e || 'northings' in e) errors.push(`extra-detail:${e.postcode}`);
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
