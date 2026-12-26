// 意义引擎第六十九门 DailyMed 药品标签 SPL 目录草案核（CMD254·liudi-real-s3bo-1225）
// 侦察真抓:DailyMed 官方 API(无 key),spls.json?pagesize=3;
// metadata.total_elements 159025 为 SPL 标签清单口径,样本为第一页三条,
// 非全部标签明细。药品结构化标签域,与 openFDA 执法报告、PubChem 分子、
// ClinicalTrials 试验不同域。样本只收 setid/title/publishedDate/splVersion,
// 不收标签正文;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:Frankfurter 汇率与 V&A Museum 探针 HTTP 200 未选
// (域较近既有门),留痕不绕、不取钥匙。
export interface DailyMedSplEntry {
  setid: string; title: string; publishedDate: string; splVersion: number;
}
export interface DailyMedSplsCatalogDraft {
  source: 'dailymed-spls'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DailyMedSplEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DAILYMED_SPLS_ENDPOINT = 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json?pagesize=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const SETID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE_RE = /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`dailymed-spls ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`dailymed-spls ${w} invalid`);
  return v;
}
export function parseDailyMedSpls(jsonText: string, limit = 3): { total: number; entries: DailyMedSplEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('dailymed-spls json invalid'); }
  const r = rec(root, 'root');
  const total = rec(r.metadata, 'metadata').total_elements;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('dailymed-spls total invalid');
  const rows = r.data;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('dailymed-spls entries missing');
  const entries: DailyMedSplEntry[] = [];
  for (const raw of rows) {
    const row = rec(raw, 'row');
    const setid = str(row.setid, 'setid');
    if (!SETID_RE.test(setid)) throw new Error(`dailymed-spls setid invalid: ${setid}`);
    const publishedDate = str(row.published_date, 'published_date');
    if (!DATE_RE.test(publishedDate)) throw new Error(`dailymed-spls date invalid: ${setid}`);
    const splVersion = row.spl_version;
    if (typeof splVersion !== 'number' || !Number.isInteger(splVersion) || splVersion <= 0) throw new Error(`dailymed-spls spl_version invalid: ${setid}`);
    if (entries.length < limit) entries.push({ setid, title: str(row.title, 'title'), publishedDate, splVersion });
  }
  return { total, entries };
}
export function verifyDailyMedSplsCatalogDraft(d: DailyMedSplsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'dailymed-spls') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DAILYMED_SPLS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('spls.json?pagesize=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.setid));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!SETID_RE.test(e.setid)) errors.push(`setid:${e.setid}`);
    if (!e.title) errors.push(`title:${e.setid}`);
    if (!DATE_RE.test(e.publishedDate)) errors.push(`date:${e.setid}`);
    if (!Number.isInteger(e.splVersion) || e.splVersion <= 0) errors.push(`splVersion:${e.setid}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
