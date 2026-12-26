// 意义引擎第一百四十门 MusicBrainz 艺术家元数据目录草案核
// (CMD254·liudi-real-s3j9-1225)
// 侦察真抓:MusicBrainz 官方开放 API(无 key),
// /ws/2/artist/?query=artist:The Beatles&fmt=json&limit=3;
// totalResults=137383 为 count 查询口径(接口明示,非垫数),
// 样本前三条,非全部艺术家明细已明标。音乐元数据域,与既有门
// 不同源,避重含 EuropePMC 第三门(同端点重复已停办,不复用)。
// 样本只收 id/name/type/country/score,不收 aliases/isnis/area/
// life-span 明细;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。候选留痕:OpenAlex HTTP429 需 key
// 未绕、catalog.data.gov 404、data.gov.au 503、DataUSA 404、
// REST Countries legacy 已弃用、ECB 超时。
export interface MusicBrainzEntry {
  id: string; name: string; type: string | null;
  country: string | null; score: number;
}
export interface MusicBrainzCatalogDraft {
  source: 'musicbrainz-artists'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: MusicBrainzEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MUSICBRAINZ_ENDPOINT = 'https://musicbrainz.org/ws/2/artist/';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`musicbrainz ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`musicbrainz ${w} invalid`);
  return v;
}
function optStr(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}
export function parseMusicBrainz(jsonText: string, limit = 3): { total: number | null; entries: MusicBrainzEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('musicbrainz json invalid'); }
  const r = rec(root, 'root');
  const total = typeof r.count === 'number' && Number.isInteger(r.count) && r.count >= 0 ? r.count : null;
  if (!Array.isArray(r.artists) || r.artists.length === 0) throw new Error('musicbrainz artists empty');
  const entries: MusicBrainzEntry[] = [];
  for (const item of r.artists) {
    const e = rec(item, 'artist');
    const id = str(e.id, 'id');
    if (!UUID_RE.test(id)) throw new Error('musicbrainz id invalid');
    if (typeof e.score !== 'number' || !Number.isInteger(e.score)) throw new Error('musicbrainz score invalid');
    if (entries.length < limit) entries.push({
      id, name: str(e.name, 'name'), type: optStr(e.type),
      country: optStr(e.country), score: e.score,
    });
  }
  return { total, entries };
}
export function verifyMusicBrainzCatalogDraft(d: MusicBrainzCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'musicbrainz-artists') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MUSICBRAINZ_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`field:${e.id}`);
    if (!Number.isInteger(e.score) || e.score < 0 || e.score > 100) errors.push(`score:${e.id}`);
    if ('aliases' in e || 'isnis' in e || 'area' in e) errors.push(`extra-detail:${e.id}`);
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
