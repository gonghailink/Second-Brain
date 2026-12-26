// 意义引擎第二十九门 Apple iTunes Search 目录草案核（CMD254·liudi-real-s6al-1225）
// 侦察真抓:itunes.apple.com 官方(Apple iTunes Search API,无 key),
// /search?term=Beatles&media=music&entity=song&limit=3;resultCount=3 受 limit=3
// 截断,非全部匹配歌曲总数,totalResults=null 不垫数。音乐媒体域,与前二十八门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface ItunesSearchEntry {
  trackId: number; trackName: string; artistName: string;
  collectionName: string; primaryGenreName: string; releaseDate: string; kind: string;
}
export interface ItunesSearchCatalogDraft {
  source: 'apple-itunes-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: ItunesSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ITUNES_SEARCH_ENDPOINT =
  'https://itunes.apple.com/search?term=Beatles&media=music&entity=song&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const RELEASE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`itunes-search ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`itunes-search ${w} invalid`);
  return v;
}
export function parseItunesSearch(jsonText: string, limit = 3): { resultCount: number; entries: ItunesSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('itunes-search json invalid'); }
  const r = rec(root, 'root');
  const resultCount = r.resultCount;
  if (typeof resultCount !== 'number' || !Number.isInteger(resultCount) || resultCount <= 0) throw new Error('itunes-search resultCount invalid');
  const results = r.results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('itunes-search results missing');
  if (resultCount !== results.length) throw new Error('itunes-search resultCount mismatch');
  const seen = new Set<number>(); const entries: ItunesSearchEntry[] = [];
  for (const raw of results.slice(0, limit)) {
    const p = rec(raw, 'results[]');
    const trackId = p.trackId;
    if (typeof trackId !== 'number' || !Number.isInteger(trackId) || trackId <= 0) throw new Error('itunes-search trackId invalid');
    if (seen.has(trackId)) throw new Error(`itunes-search entry duplicate: ${trackId}`);
    seen.add(trackId);
    const kind = str(p.kind, 'kind');
    if (kind !== 'song') throw new Error('itunes-search kind invalid');
    const releaseDate = str(p.releaseDate, 'releaseDate');
    if (!RELEASE_RE.test(releaseDate)) throw new Error('itunes-search releaseDate invalid');
    entries.push({
      trackId,
      trackName: str(p.trackName, 'trackName'),
      artistName: str(p.artistName, 'artistName'),
      collectionName: str(p.collectionName, 'collectionName'),
      primaryGenreName: str(p.primaryGenreName, 'primaryGenreName'),
      releaseDate, kind,
    });
  }
  return { resultCount, entries };
}
export function verifyItunesSearchCatalogDraft(d: ItunesSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'apple-itunes-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ITUNES_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.trackId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.trackId) || e.trackId <= 0) errors.push(`trackId:${e.trackId}`);
    if (!e.trackName || !e.artistName || !e.collectionName || !e.primaryGenreName) errors.push(`fields:${e.trackId}`);
    if (e.kind !== 'song') errors.push(`kind:${e.trackId}`);
    if (!RELEASE_RE.test(e.releaseDate)) errors.push(`releaseDate:${e.trackId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
