// 意义引擎第五十四门 Internet Archive 数字档案目录草案核（CMD254·liudi-real-s1bj-1225）
// 侦察真抓:Internet Archive 官方 advancedsearch API(无 key),
// q=mediatype:texts AND language:eng,rows=3;response.numFound=26095808
// 为该查询口径命中总数,样本为第一页三条,非全部档案明细。
// 数字档案域,与 LOC 馆藏、Open Library 书目不同域。样本只收 identifier/title/year;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface InternetArchiveEntry {
  identifier: string; title: string; year: number;
}
export interface InternetArchiveCatalogDraft {
  source: 'internet-archive'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: InternetArchiveEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const INTERNET_ARCHIVE_ENDPOINT = 'https://archive.org/advancedsearch.php?q=mediatype%3Atexts%20AND%20language%3Aeng&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&rows=3&page=1&output=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`internet-archive ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`internet-archive ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`internet-archive ${w} invalid`);
  return v;
}
export function parseInternetArchive(jsonText: string, limit = 3): { total: number; entries: InternetArchiveEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('internet-archive json invalid'); }
  const response = rec(rec(root, 'root').response, 'response');
  if (!Array.isArray(response.docs) || response.docs.length === 0) throw new Error('internet-archive entries missing');
  const total = num(response.numFound, 'response.numFound');
  if (!Number.isInteger(total) || total <= 0) throw new Error('internet-archive total invalid');
  const entries: InternetArchiveEntry[] = [];
  for (const raw of response.docs) {
    const d = rec(raw, 'doc');
    const identifier = str(d.identifier, 'identifier');
    if (!IDENTIFIER_RE.test(identifier)) throw new Error(`internet-archive identifier invalid: ${identifier}`);
    const year = num(d.year, 'year');
    if (!Number.isInteger(year) || year <= 0) throw new Error(`internet-archive year invalid: ${identifier}`);
    if (entries.length < limit) entries.push({ identifier, title: str(d.title, 'title'), year });
  }
  return { total, entries };
}
export function verifyInternetArchiveCatalogDraft(d: InternetArchiveCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'internet-archive') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== INTERNET_ARCHIVE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('advancedsearch query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.identifier));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!IDENTIFIER_RE.test(e.identifier)) errors.push(`identifier:${e.identifier}`);
    if (!e.title) errors.push(`title:${e.identifier}`);
    if (!Number.isInteger(e.year) || e.year <= 0) errors.push(`year:${e.identifier}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
