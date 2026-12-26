// 意义引擎第一百四十四门 UNHCR 难民人口统计目录草案核
// (CMD254·liudi-real-s1k9-1225)
// 侦察真抓:UNHCR 官方 Refugee Statistics API(无 key),
// /population/v1/population/?year=2023&coo_all=true&limit=3;
// 接口 total=[] 未给总数,totalResults=null 诚实不垫数
// (maxPages=69 为分页口径非条目总数,不冒充)。难民人口域,
// 与 USGS 第5门地震、Crossref 第2门学术作品、EuropePMC
// 第3门文献检索不同源不同域,已查实盘 138 件草案避重。
// 样本只收 year/coo/cooName/refugees/asylumSeekers/idps,
// 不收 coa 明细/stateless/ooc/oip/hst;许可未核、商用不
// 假设,送判/八维/真读恒 pending,不绕、不取钥匙。
export interface UnhcrEntry {
  year: number; coo: string; cooName: string;
  refugees: number; asylumSeekers: number; idps: number;
}
export interface UnhcrCatalogDraft {
  source: 'unhcr-population'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: UnhcrEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UNHCR_ENDPOINT = 'https://api.unhcr.org/population/v1/population/';
const SHA256_RE = /^[0-9a-f]{64}$/;
const COO_RE = /^[A-Z]{3}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`unhcr ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error(`unhcr ${w} invalid`);
  return n;
}
export function parseUnhcr(jsonText: string, limit = 3): { total: number | null; entries: UnhcrEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('unhcr json invalid'); }
  const r = rec(root, 'root');
  const items = r.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error('unhcr items empty');
  const entries: UnhcrEntry[] = [];
  for (const item of items) {
    const e = rec(item, 'item');
    const coo = e.coo;
    if (typeof coo !== 'string' || !COO_RE.test(coo)) throw new Error('unhcr coo invalid');
    const cooName = e.coo_name;
    if (typeof cooName !== 'string' || cooName.length === 0) throw new Error('unhcr coo_name invalid');
    if (entries.length < limit) entries.push({
      year: num(e.year, 'year'), coo, cooName,
      refugees: num(e.refugees, 'refugees'),
      asylumSeekers: num(e.asylum_seekers, 'asylum_seekers'),
      idps: num(e.idps, 'idps'),
    });
  }
  return { total: null, entries };
}
export function verifyUnhcrCatalogDraft(d: UnhcrCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'unhcr-population') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UNHCR_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults-padded');
  if (!d.totalResultsScope.includes('total=[]')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const coos = new Set(d.entries.map((e) => e.coo));
  if (coos.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!COO_RE.test(e.coo) || !e.cooName) errors.push(`field:${e.coo}`);
    if (!Number.isInteger(e.year) || e.year < 1951) errors.push(`year:${e.coo}`);
    if (e.refugees < 0 || e.asylumSeekers < 0 || e.idps < 0) errors.push(`count:${e.coo}`);
    if ('coa' in e || 'stateless' in e || 'hst' in e) errors.push(`extra-detail:${e.coo}`);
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
