// 意义引擎第九十三门 WoRMS 海洋物种名录目录草案核（CMD254·liudi-real-s3d2-1225）
// 侦察真抓:marinespecies.org 官方 REST AphiaRecordsByName(无 key),
// name=Gadus like=true marine_only=true;响应为数组 50 条(分页上限),
// 未给总数,totalResults=null 诚实不垫数,样本为第一页三条,非全部
// WoRMS 名录明细。海洋分类名录域,与 OBIS 海洋出现记录、GBIF 物种
// 出现、Catalogue of Life 数据集目录不同域。样本只收
// aphiaId/scientificName/authority/status/rank/family,
// url/citation/分类阶元全表不收;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选留痕:catalog.data.gov package_search 探针
// HTTP404、Open Brewery DB 探针 HTTP403、Jikan 探针连接被关、
// Google Books 探针挂死无响应,不绕、不取钥匙。
export interface WormsAphiaEntry {
  aphiaId: number; scientificName: string; authority: string;
  status: string; rank: string; family: string;
}
export interface WormsAphiaRecordsCatalogDraft {
  source: 'worms-aphia-records'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: WormsAphiaEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WORMS_APHIA_RECORDS_ENDPOINT = 'https://www.marinespecies.org/rest/AphiaRecordsByName/Gadus?like=true&marine_only=true';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`worms-aphia-records ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseWormsAphiaRecords(jsonText: string, limit = 3): { total: number | null; entries: WormsAphiaEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('worms-aphia-records json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('worms-aphia-records results missing');
  const entries: WormsAphiaEntry[] = [];
  for (const raw of root) {
    const r = rec(raw, 'record');
    if (!Number.isInteger(r.AphiaID) || (r.AphiaID as number) <= 0) throw new Error('worms-aphia-records aphiaId invalid');
    for (const k of ['scientificname', 'authority', 'status', 'rank', 'family'] as const) {
      if (typeof r[k] !== 'string' || (r[k] as string).length === 0) throw new Error(`worms-aphia-records ${k} invalid`);
    }
    if (entries.length < limit) entries.push({ aphiaId: r.AphiaID as number, scientificName: r.scientificname as string, authority: r.authority as string, status: r.status as string, rank: r.rank as string, family: r.family as string });
  }
  return { total: null, entries };
}
export function verifyWormsAphiaRecordsCatalogDraft(d: WormsAphiaRecordsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'worms-aphia-records') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WORMS_APHIA_RECORDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('like=true')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.aphiaId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.aphiaId) || e.aphiaId <= 0) errors.push(`aphiaId:${e.aphiaId}`);
    if (!e.scientificName || !e.authority || !e.status || !e.rank || !e.family) errors.push(`entry:${e.aphiaId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
