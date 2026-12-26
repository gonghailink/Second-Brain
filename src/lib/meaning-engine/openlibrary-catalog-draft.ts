// 意义引擎第四十一门 Open Library 作品目录草案核（CMD254·liudi-real-s2as-1225）
// 侦察真抓:openlibrary.org 官方(Internet Archive 运营,无 key),
// /search.json?q=the+lord+of+the+rings&limit=3&fields=key,title,author_name,first_publish_year,edition_count;
// numFound=1135 为该查询口径,非全部 Open Library 作品。开放书目作品/版本目录域,
// 与前四十门(至 FSA 食品卫生评级;LOC 为美国国会图书馆馆藏检索,本门为作品/版本聚合目录)不同源不同域。
// 备选 OpenAlex/Semantic Scholar 均 HTTP429 限流、data.gov.uk CKAN HTTP301 技术困难页,均留痕不绕。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface OpenLibraryEntry {
  key: string; title: string; authorName: string[];
  firstPublishYear: number; editionCount: number;
}
export interface OpenLibraryCatalogDraft {
  source: 'openlibrary'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpenLibraryEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENLIBRARY_ENDPOINT = 'https://openlibrary.org/search.json?q=the+lord+of+the+rings&limit=3&fields=key,title,author_name,first_publish_year,edition_count';
export const OPENLIBRARY_TOTAL = 1135;
const SHA256_RE = /^[0-9a-f]{64}$/;
const KEY_RE = /^\/works\/OL\d+W$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`openlibrary ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseOpenLibrary(jsonText: string, limit = 3): { total: number; entries: OpenLibraryEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('openlibrary json invalid'); }
  const o = rec(root, 'root');
  if (o.numFoundExact !== true) throw new Error('openlibrary numFoundExact invalid');
  if (typeof o.numFound !== 'number' || !Number.isInteger(o.numFound) || o.numFound <= 0) throw new Error('openlibrary numFound invalid');
  if (!Array.isArray(o.docs) || o.docs.length === 0) throw new Error('openlibrary docs missing');
  const seen = new Set<string>(); const entries: OpenLibraryEntry[] = [];
  for (const raw of o.docs) {
    const it = rec(raw, 'docs[]');
    if (typeof it.key !== 'string' || !KEY_RE.test(it.key)) throw new Error('openlibrary key invalid');
    if (seen.has(it.key)) throw new Error(`openlibrary entry duplicate: ${it.key}`);
    seen.add(it.key);
    if (typeof it.title !== 'string' || it.title.length === 0) throw new Error('openlibrary title missing');
    if (!Array.isArray(it.author_name) || it.author_name.length === 0 || !it.author_name.every((a) => typeof a === 'string' && a.length > 0)) throw new Error('openlibrary author_name invalid');
    if (typeof it.first_publish_year !== 'number' || !Number.isInteger(it.first_publish_year) || it.first_publish_year <= 0) throw new Error('openlibrary first_publish_year invalid');
    if (typeof it.edition_count !== 'number' || !Number.isInteger(it.edition_count) || it.edition_count <= 0) throw new Error('openlibrary edition_count invalid');
    if (entries.length < limit) entries.push({
      key: it.key, title: it.title, authorName: it.author_name as string[],
      firstPublishYear: it.first_publish_year, editionCount: it.edition_count,
    });
  }
  return { total: o.numFound, entries };
}
export function verifyOpenLibraryCatalogDraft(d: OpenLibraryCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openlibrary') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENLIBRARY_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== OPENLIBRARY_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('the lord of the rings')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.key));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!KEY_RE.test(e.key)) errors.push(`key:${e.key}`);
    if (!e.title || e.authorName.length === 0 || !Number.isInteger(e.firstPublishYear) || e.firstPublishYear <= 0 || !Number.isInteger(e.editionCount) || e.editionCount <= 0) errors.push(`fields:${e.key}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
