// 意义引擎第九十门 Gutendex 书目检索目录草案核（CMD254·liudi-real-s1e3-1225）
// 侦察真抓:gutendex.com 官方 books API(无 key),search=climate;
// count 24 为 search=climate 查询口径,样本为第一页三条,非全部
// Project Gutenberg 书目明细。Gutenberg 公版书目域,与 OpenLibrary
// 作品目录、LOC 馆藏检索不同域。样本只收
// id/title/downloadCount/languages/copyright/mediaType,
// 作者/主题/格式链接不收;许可未核、商用不假设,送判/八维/真读
// 恒 pending。候选留痕:PatentsView 探针连接被关、IMF DataMapper
// 探针 HTTP 403、Launch Library 探针 HTTP 429、Census ACS 探针
// 返回 Missing Key 页,不绕、不取钥匙。
export interface GutendexBookEntry {
  id: number; title: string; downloadCount: number;
  languages: string[]; copyright: boolean; mediaType: string;
}
export interface GutendexBooksCatalogDraft {
  source: 'gutendex-books'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: GutendexBookEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GUTENDEX_BOOKS_ENDPOINT = 'https://gutendex.com/books/?search=climate';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`gutendex-books ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseGutendexBooks(jsonText: string, limit = 3): { total: number; entries: GutendexBookEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('gutendex-books json invalid'); }
  const r0 = rec(root, 'root');
  const total = r0.count;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('gutendex-books count invalid');
  const rows = r0.results;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('gutendex-books results missing');
  const entries: GutendexBookEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'book');
    if (!Number.isInteger(r.id) || (r.id as number) <= 0) throw new Error('gutendex-books id invalid');
    if (typeof r.title !== 'string' || r.title.length === 0) throw new Error('gutendex-books title invalid');
    if (!Number.isInteger(r.download_count) || (r.download_count as number) < 0) throw new Error('gutendex-books downloadCount invalid');
    if (!Array.isArray(r.languages) || r.languages.length === 0 || !r.languages.every((x) => typeof x === 'string' && x.length > 0)) throw new Error('gutendex-books languages invalid');
    if (typeof r.copyright !== 'boolean') throw new Error('gutendex-books copyright invalid');
    if (typeof r.media_type !== 'string' || r.media_type.length === 0) throw new Error('gutendex-books mediaType invalid');
    if (entries.length < limit) entries.push({ id: r.id as number, title: r.title, downloadCount: r.download_count as number, languages: r.languages as string[], copyright: r.copyright, mediaType: r.media_type });
  }
  return { total: total as number, entries };
}
export function verifyGutendexBooksCatalogDraft(d: GutendexBooksCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'gutendex-books') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GUTENDEX_BOOKS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('search=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!Number.isInteger(e.downloadCount) || e.downloadCount < 0) errors.push(`downloadCount:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
