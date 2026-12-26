// 意义引擎第一百三十三门 PoetryDB 诗人目录草案核
// (CMD254·liudi-real-s2j8-1225)
// 侦察真抓:PoetryDB(无 key),/author;totalResults=129
// (authors 数组长度口径,样本前三条,非全部诗人明细已明标)。
// 诗歌作者目录域,与 Gutendex/Open Library 书目检索不同域。
// 样本只收 authorName,不收诗作明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:REST Countries v3.1 已弃用(deprecated)未选;
// DataUSA state population HTTP404 未选不绕。
export interface PoetryDbAuthorEntry {
  authorName: string;
}
export interface PoetryDbAuthorsCatalogDraft {
  source: 'poetrydb-authors'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: PoetryDbAuthorEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const POETRYDB_AUTHORS_ENDPOINT = 'https://poetrydb.org/author';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`poetrydb-authors ${w} not object`);
  return v as Record<string, unknown>;
}
export function parsePoetryDbAuthors(jsonText: string, limit = 3): { total: number; entries: PoetryDbAuthorEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('poetrydb-authors json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.authors) || r.authors.length === 0) throw new Error('poetrydb-authors authors empty');
  const entries: PoetryDbAuthorEntry[] = [];
  for (const item of r.authors) {
    if (typeof item !== 'string' || item.length === 0) throw new Error('poetrydb-authors authorName invalid');
    if (entries.length < limit) entries.push({ authorName: item });
  }
  return { total: r.authors.length, entries };
}
export function verifyPoetryDbAuthorsCatalogDraft(d: PoetryDbAuthorsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'poetrydb-authors') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== POETRYDB_AUTHORS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('array length')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.authorName));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (typeof e.authorName !== 'string' || e.authorName.length === 0) errors.push(`authorName:${e.authorName}`);
    if (Object.keys(e).length !== 1) errors.push(`extra-detail:${e.authorName}`);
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
