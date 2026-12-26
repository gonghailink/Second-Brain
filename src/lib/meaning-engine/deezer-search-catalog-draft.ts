// 意义引擎第九十一门 Deezer 音乐检索目录草案核（CMD254·liudi-real-s2d4-1225）
// 侦察真抓:api.deezer.com 官方 search API(无 key),q=climate;
// total 298 为 q=climate 查询口径,样本为第一页三条,非全部 Deezer
// 曲目明细。音乐曲目检索域,与 Apple iTunes Search 推广目录、
// Gutendex 书目不同域。样本只收 id/title/duration/rank/explicitLyrics,
// 艺人/专辑/link/preview/isrc 不收;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选留痕:OpenAlex works 探针 HTTP 429、Jikan anime
// 探针超时、OpenCitations citations 探针 HTTP 200 未选(单 DOI 引用
// 清单无检索总数)、TVmaze 探针 HTTP 200 未选,不绕、不取钥匙。
export interface DeezerSearchEntry {
  id: number; title: string; duration: number;
  rank: number; explicitLyrics: boolean;
}
export interface DeezerSearchCatalogDraft {
  source: 'deezer-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DeezerSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DEEZER_SEARCH_ENDPOINT = 'https://api.deezer.com/search?q=climate&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`deezer-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseDeezerSearch(jsonText: string, limit = 3): { total: number; entries: DeezerSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('deezer-search json invalid'); }
  const r = rec(root, 'root');
  const total = r.total;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('deezer-search total invalid');
  const rows = r.data;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('deezer-search data missing');
  const entries: DeezerSearchEntry[] = [];
  for (const raw of rows) {
    const h = rec(raw, 'track');
    if (!Number.isInteger(h.id) || (h.id as number) <= 0) throw new Error('deezer-search id invalid');
    if (typeof h.title !== 'string' || h.title.length === 0) throw new Error('deezer-search title invalid');
    if (!Number.isInteger(h.duration) || (h.duration as number) <= 0) throw new Error('deezer-search duration invalid');
    if (!Number.isInteger(h.rank) || (h.rank as number) < 0) throw new Error('deezer-search rank invalid');
    if (typeof h.explicit_lyrics !== 'boolean') throw new Error('deezer-search explicitLyrics invalid');
    if (entries.length < limit) entries.push({ id: h.id as number, title: h.title, duration: h.duration as number, rank: h.rank as number, explicitLyrics: h.explicit_lyrics });
  }
  return { total: total as number, entries };
}
export function verifyDeezerSearchCatalogDraft(d: DeezerSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'deezer-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DEEZER_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('q=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!Number.isInteger(e.duration) || e.duration <= 0) errors.push(`duration:${e.id}`);
    if (!Number.isInteger(e.rank) || e.rank < 0) errors.push(`rank:${e.id}`);
    if (typeof e.explicitLyrics !== 'boolean') errors.push(`explicitLyrics:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
