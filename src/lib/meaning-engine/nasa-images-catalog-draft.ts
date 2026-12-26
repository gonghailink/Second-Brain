// 意义引擎第十九门 NASA 影像库目录草案核（CMD254·liudi-real-s6z-1225）
// 侦察真抓:images-api.nasa.gov 官方(NASA Image and Video Library,无 key),
// q=Apollo 11&media_type=image&page_size=3,total_hits=1522 为该查询命中口径,
// 非全库总数。航天影像域,与前十八门不同域。许可未核,商用不假设;
// 只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface NasaImagesEntry {
  nasaId: string; title: string; dateCreated: string;
  center: string; mediaType: string;
}
export interface NasaImagesCatalogDraft {
  source: 'nasa-images'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NasaImagesEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NASA_IMAGES_ENDPOINT = 'https://images-api.nasa.gov/search';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NASA_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nasa ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`nasa ${w} missing`);
  return v.trim();
}
export function parseNasaImages(jsonText: string, limit = 3): { total: number; entries: NasaImagesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nasa json invalid'); }
  const collection = rec(rec(root, 'root').collection, 'collection');
  const total = rec(collection.metadata, 'metadata').total_hits;
  if (!Number.isInteger(total) || (total as number) < 0) throw new Error('nasa total_hits invalid');
  if (!Array.isArray(collection.items) || collection.items.length === 0) throw new Error('nasa items missing');
  const seen = new Set<string>(); const entries: NasaImagesEntry[] = [];
  for (const raw of collection.items.slice(0, limit)) {
    const data = rec(raw, 'items[]').data;
    if (!Array.isArray(data) || data.length === 0) throw new Error('nasa data missing');
    const d = rec(data[0], 'data[0]');
    const nasaId = str(d.nasa_id, 'nasa_id');
    if (!NASA_ID_RE.test(nasaId)) throw new Error('nasa nasa_id invalid');
    if (seen.has(nasaId)) throw new Error(`nasa entry duplicate: ${nasaId}`);
    seen.add(nasaId);
    const dateCreated = str(d.date_created, 'date_created');
    if (!DATE_RE.test(dateCreated)) throw new Error('nasa date_created invalid');
    const mediaType = str(d.media_type, 'media_type');
    if (mediaType !== 'image') throw new Error('nasa media_type invalid');
    entries.push({ nasaId, title: str(d.title, 'title'), dateCreated, center: str(d.center, 'center'), mediaType });
  }
  return { total: total as number, entries };
}
export function verifyNasaImagesCatalogDraft(d: NasaImagesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nasa-images') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NASA_IMAGES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total_hits')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.nasaId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!NASA_ID_RE.test(e.nasaId)) errors.push(`nasaId:${e.nasaId}`);
    if (!DATE_RE.test(e.dateCreated)) errors.push(`dateCreated:${e.nasaId}`);
    if (e.mediaType !== 'image') errors.push(`mediaType:${e.nasaId}`);
    if (!e.title || !e.center) errors.push(`identity:${e.nasaId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
