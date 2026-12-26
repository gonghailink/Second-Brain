// 意义引擎第八门 GBIF 目录草案核（CMD254·liudi-real-s2m-1225）
// 侦察真抓:GBIF 官方 api.gbif.org/v1/occurrence/search(无 key),
// hasCoordinate=true&year=2026 最近 3 条物种出现记录(植物/动物/真菌三界)。
// totalResults 是该查询口径 count,非全 GBIF 总数,不冒充。逐条许可不一
// (样本含 CC BY / CC0 / CC BY-NC),商用不假设。本文件只做真样本解析+
// 草案卡校验,不冒充送判/八维/真读;三者恒 pending。
export interface GbifOccurrenceEntry {
  id: string; scientificName: string; species: string; kingdom: string;
  country: string; decimalLatitude: number; decimalLongitude: number;
  eventDate: string; year: number; basisOfRecord: string;
  datasetKey: string; license: string;
}
export interface GbifCatalogDraft {
  source: 'gbif-occurrence'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number;
  entries: GbifOccurrenceEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GBIF_ENDPOINT = 'https://api.gbif.org/v1/occurrence/search';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`gbif ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`gbif ${w} missing`);
  return v.trim();
}
function coord(v: unknown, w: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    throw new Error(`gbif ${w} invalid`);
  }
  return v;
}
export function parseGbifOccurrences(jsonText: string, limit = 3): {
  totalResults: number; entries: GbifOccurrenceEntry[];
} {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('gbif json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('gbif results missing');
  const totalResults = r.count;
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults)
      || totalResults < r.results.length) {
    throw new Error('gbif count invalid');
  }
  const seen = new Set<string>();
  const entries: GbifOccurrenceEntry[] = [];
  for (const raw of r.results.slice(0, limit)) {
    const x = rec(raw, 'results[]');
    if (typeof x.key !== 'number' || !Number.isInteger(x.key) || x.key <= 0) {
      throw new Error('gbif key invalid');
    }
    const id = String(x.key);
    if (seen.has(id)) throw new Error(`gbif entry duplicate: ${id}`);
    seen.add(id);
    const year = x.year;
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 1500 || year > 2100) {
      throw new Error('gbif year invalid');
    }
    const datasetKey = str(x.datasetKey, 'datasetKey');
    if (!UUID_RE.test(datasetKey)) throw new Error('gbif datasetKey invalid');
    const license = str(x.license, 'license');
    if (!license.startsWith('http')) throw new Error('gbif license invalid');
    entries.push({
      id,
      scientificName: str(x.scientificName, 'scientificName'),
      species: str(x.species, 'species'),
      kingdom: str(x.kingdom, 'kingdom'),
      country: str(x.country, 'country'),
      decimalLatitude: coord(x.decimalLatitude, 'decimalLatitude', -90, 90),
      decimalLongitude: coord(x.decimalLongitude, 'decimalLongitude', -180, 180),
      eventDate: str(x.eventDate, 'eventDate'),
      year,
      basisOfRecord: str(x.basisOfRecord, 'basisOfRecord'),
      datasetKey,
      license,
    });
  }
  return { totalResults, entries };
}
export function verifyGbifCatalogDraft(d: GbifCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'gbif-occurrence') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GBIF_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!d.totalResultsScope.includes('query-scoped')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  if (d.totalResults < d.sampleCount) errors.push('totalResults');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^\d+$/.test(e.id)) errors.push(`id:${e.id}`);
    if (e.decimalLatitude < -90 || e.decimalLatitude > 90) errors.push(`lat:${e.id}`);
    if (e.decimalLongitude < -180 || e.decimalLongitude > 180) errors.push(`lng:${e.id}`);
    if (!UUID_RE.test(e.datasetKey)) errors.push(`datasetKey:${e.id}`);
    if (!e.license.startsWith('http')) errors.push(`license:${e.id}`);
    if (e.year !== 2026) errors.push(`year:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
