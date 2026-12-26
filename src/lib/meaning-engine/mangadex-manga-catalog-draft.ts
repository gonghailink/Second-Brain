// 意义引擎第一百九十一门 MangaDex 漫画目录
// 草案核(CMD254·liudi-real-s6k60-1225)
// 侦察真抓:MangaDex 官方 API(无 key),
// /manga?limit=3 JSON;接口 total=96113 为
// 漫画集合口径,totalResults=96113 明标、
// 非全部明细,本次实查返回 3 部,样本前三
// 非全部明细。漫画目录域,与既有
// gutendex-books/openlibrary/scryfall-cards
// 等不同源,已查实盘 185 件草案避重,避
// 重复门 96/138/139/143/145/172。样本只收
// id/title/status,不收 altTitles/description/
// tags 等明细;许可未核、商用不假设,送判/
// 八维/真读恒 pending。
export interface MangaDexMangaEntry {
  id: string; title: string; status: string;
}
export interface MangaDexMangaCatalogDraft {
  source: 'mangadex-manga'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: MangaDexMangaEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MANGADEX_MANGA_ENDPOINT = 'https://api.mangadex.org/manga?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseMangaDexManga(payload: unknown, limit = 3): { total: number | null; entries: MangaDexMangaEntry[] } {
  const p = payload as Record<string, unknown> | null;
  const data = p?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('mangadex-manga entries empty');
  const total = typeof p?.total === 'number' ? p.total : null;
  const entries: MangaDexMangaEntry[] = [];
  for (const item of data) {
    const e = item as Record<string, unknown>;
    const attrs = e.attributes as Record<string, unknown> | undefined;
    const titleObj = attrs?.title as Record<string, unknown> | undefined;
    const title = titleObj ? Object.values(titleObj).find((v) => typeof v === 'string' && v) : undefined;
    if (typeof e.id !== 'string' || !e.id || typeof title !== 'string' || !title || typeof attrs?.status !== 'string' || !attrs.status) {
      throw new Error('mangadex-manga field invalid');
    }
    if (entries.length < limit) entries.push({ id: e.id, title, status: attrs.status });
  }
  if (entries.length === 0) throw new Error('mangadex-manga entries empty');
  return { total, entries };
}
export function verifyMangaDexMangaCatalogDraft(d: MangaDexMangaCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'mangadex-manga') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MANGADEX_MANGA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 96113) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total=96113')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || !e.status) errors.push(`field:${e.id}`);
    if ('altTitles' in e || 'description' in e || 'tags' in e) errors.push(`extra-detail:${e.id}`);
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
