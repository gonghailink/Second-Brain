// 意义引擎第九十六门 TVmaze 电视剧检索目录草案核（CMD254·liudi-real-s2d8-1225）
// 侦察真抓:api.tvmaze.com 官方 search API(无 key),q=climate 检索;
// 结果数组长度 10 为 q=climate 查询口径,样本为前三条,非全部 TVmaze
// 剧目明细。电视剧检索域,与 Deezer 音乐检索、CityBikes 单车网络、
// Jolpica F1 车手不同域。样本只收 id/name/type/language/status/
// premiered,url/summary/image/network/externals 不收;许可未核、商用
// 不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
export interface TvmazeShowEntry {
  id: number; name: string; type: string; language: string;
  status: string; premiered: string;
}
export interface TvmazeSearchCatalogDraft {
  source: 'tvmaze-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: TvmazeShowEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const TVMAZE_SEARCH_ENDPOINT = 'https://api.tvmaze.com/search/shows?q=climate';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`tvmaze-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseTvmazeSearch(jsonText: string, limit = 3): { total: number; entries: TvmazeShowEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('tvmaze-search json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('tvmaze-search results missing');
  const entries: TvmazeShowEntry[] = [];
  for (const raw of root) {
    const s = rec(rec(raw, 'result').show, 'show');
    if (!Number.isInteger(s.id) || (s.id as number) <= 0) throw new Error('tvmaze-search id invalid');
    for (const k of ['name', 'type', 'language', 'status'] as const) {
      if (typeof s[k] !== 'string' || (s[k] as string).length === 0) throw new Error(`tvmaze-search ${k} invalid`);
    }
    if (typeof s.premiered !== 'string' || !DATE_RE.test(s.premiered)) throw new Error('tvmaze-search premiered invalid');
    if (entries.length < limit) entries.push({ id: s.id as number, name: s.name as string, type: s.type as string, language: s.language as string, status: s.status as string, premiered: s.premiered });
  }
  return { total: root.length, entries };
}
export function verifyTvmazeSearchCatalogDraft(d: TvmazeSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'tvmaze-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== TVMAZE_SEARCH_ENDPOINT) errors.push('endpoint');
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
    if (!e.name || !e.type || !e.language || !e.status) errors.push(`fields:${e.id}`);
    if (!DATE_RE.test(e.premiered)) errors.push(`premiered:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
