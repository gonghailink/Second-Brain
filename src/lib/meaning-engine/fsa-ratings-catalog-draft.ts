// 意义引擎第四十门 UK Food Standards Agency 食品卫生评级目录草案核（CMD254·liudi-real-s3au-1225）
// 侦察真抓:api.ratings.food.gov.uk 官方(Food Standards Agency,无 key,x-api-version:2),
// /Establishments?pageSize=3&businessTypeId=1;meta.totalCount=140511 为 businessTypeId=1
// (Restaurant/Cafe/Canteen)查询口径,非全部食品经营场所。英国食品卫生评级域,
// 与前三十九门(至 EA 洪水预警)不同域。地址/邮箱/电话/邮编源内字段不入草案条目。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface FsaRatingEntry {
  fhrsId: number; businessName: string; businessType: string;
  ratingValue: string; ratingDate: string; localAuthorityName: string;
  schemeType: string;
}
export interface FsaRatingsCatalogDraft {
  source: 'fsa-ratings'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: FsaRatingEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FSA_RATINGS_ENDPOINT = 'https://api.ratings.food.gov.uk/Establishments?pageSize=3&businessTypeId=1';
export const FSA_RATINGS_TOTAL = 140511;
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}T00:00:00$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`fsa-ratings ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseFsaRatings(jsonText: string, limit = 3): { total: number; entries: FsaRatingEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('fsa-ratings json invalid'); }
  const o = rec(root, 'root');
  const meta = rec(o.meta, 'meta');
  if (meta.returncode !== 'OK') throw new Error('fsa-ratings returncode invalid');
  if (typeof meta.totalCount !== 'number' || !Number.isInteger(meta.totalCount) || meta.totalCount <= 0) throw new Error('fsa-ratings totalCount invalid');
  if (!Array.isArray(o.establishments) || o.establishments.length === 0) throw new Error('fsa-ratings establishments missing');
  const seen = new Set<number>(); const entries: FsaRatingEntry[] = [];
  for (const raw of o.establishments) {
    const it = rec(raw, 'establishments[]');
    if (typeof it.FHRSID !== 'number' || !Number.isInteger(it.FHRSID) || it.FHRSID <= 0) throw new Error('fsa-ratings FHRSID invalid');
    if (seen.has(it.FHRSID)) throw new Error(`fsa-ratings entry duplicate: ${it.FHRSID}`);
    seen.add(it.FHRSID);
    for (const k of ['BusinessName', 'BusinessType', 'RatingValue', 'LocalAuthorityName', 'SchemeType'] as const) {
      if (typeof it[k] !== 'string' || (it[k] as string).length === 0) throw new Error(`fsa-ratings ${k} missing`);
    }
    if (it.BusinessTypeID !== 1) throw new Error('fsa-ratings BusinessTypeID invalid');
    if (typeof it.RatingDate !== 'string' || !DATE_RE.test(it.RatingDate)) throw new Error('fsa-ratings RatingDate invalid');
    if (entries.length < limit) entries.push({
      fhrsId: it.FHRSID, businessName: it.BusinessName as string,
      businessType: it.BusinessType as string, ratingValue: it.RatingValue as string,
      ratingDate: it.RatingDate, localAuthorityName: it.LocalAuthorityName as string,
      schemeType: it.SchemeType as string,
    });
  }
  return { total: meta.totalCount, entries };
}
export function verifyFsaRatingsCatalogDraft(d: FsaRatingsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'fsa-ratings') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FSA_RATINGS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== FSA_RATINGS_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('businessTypeId=1')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.fhrsId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.fhrsId) || e.fhrsId <= 0) errors.push(`id:${e.fhrsId}`);
    if (!e.businessName || e.businessType !== 'Restaurant/Cafe/Canteen' || !e.ratingValue || !e.localAuthorityName || e.schemeType !== 'FHRS') errors.push(`fields:${e.fhrsId}`);
    if (!DATE_RE.test(e.ratingDate)) errors.push(`ratingDate:${e.fhrsId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
