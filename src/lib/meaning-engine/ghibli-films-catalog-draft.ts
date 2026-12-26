// 意义引擎第一百二十七门 Studio Ghibli 影片目录草案核
// (CMD254·liudi-real-s3i4-1225)
// 侦察真抓:Studio Ghibli API(无 key),/films?limit=3;
// 接口未给总数,totalResults=null 诚实不垫数(limit=3 返回
// 数组口径,样本前三条,非全部影片明细已明标)。
// 动画影片目录域,与 TVmaze 剧集、TheMealDB 菜谱、
// Chess.com 排行榜不同域。样本只收 id/title/director/
// releaseYear/runningTimeMinutes/rtScore,不收 description/
// image/movie_banner/people 外链明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Open Brewery DB HTTP403 被拦未选不绕。
export interface GhibliFilmEntry {
  id: string; title: string; director: string;
  releaseYear: number; runningTimeMinutes: number; rtScore: number;
}
export interface GhibliFilmsCatalogDraft {
  source: 'ghibli-films'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: GhibliFilmEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GHIBLI_FILMS_ENDPOINT = 'https://ghibliapi.vercel.app/films?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ghibli-films ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ghibli-films ${w} invalid`);
  return v;
}
function numStr(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isInteger(n) || n <= 0) throw new Error(`ghibli-films ${w} invalid`);
  return n;
}
export function parseGhibliFilms(jsonText: string, limit = 3): { total: null; entries: GhibliFilmEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ghibli-films json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('ghibli-films films missing');
  const entries: GhibliFilmEntry[] = [];
  for (const raw of root) {
    const e = rec(raw, 'entry');
    const id = str(e.id, 'id');
    if (!UUID_RE.test(id)) throw new Error('ghibli-films id invalid');
    if (entries.length < limit) entries.push({
      id,
      title: str(e.title, 'title'),
      director: str(e.director, 'director'),
      releaseYear: numStr(e.release_date, 'release_date'),
      runningTimeMinutes: numStr(e.running_time, 'running_time'),
      rtScore: numStr(e.rt_score, 'rt_score'),
    });
  }
  return { total: null, entries };
}
export function verifyGhibliFilmsCatalogDraft(d: GhibliFilmsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ghibli-films') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GHIBLI_FILMS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.title || !e.director) errors.push(`title/director:${e.id}`);
    if (!Number.isInteger(e.releaseYear) || e.releaseYear <= 0) errors.push(`releaseYear:${e.id}`);
    if (!Number.isInteger(e.runningTimeMinutes) || e.runningTimeMinutes <= 0) errors.push(`runningTime:${e.id}`);
    if (!Number.isInteger(e.rtScore) || e.rtScore <= 0 || e.rtScore > 100) errors.push(`rtScore:${e.id}`);
    if ('description' in e || 'image' in e || 'movie_banner' in e || 'people' in e) errors.push(`extra-detail:${e.id}`);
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
