// 意义引擎第四十九门 iNaturalist 公民科学观测目录草案核（CMD254·liudi-real-s2ba-1225）
// 侦察真抓:iNaturalist 官方 observations API v1(无 key),
// /v1/observations?taxon_name=Panthera%20leo&per_page=3&order=desc&order_by=created_at;
// total_results=27583 为 taxon_name=Panthera leo 查询口径,样本为按 created_at
// 最新三条,非全部 iNaturalist 观测。公民科学观测域,与 GBIF 出现记录聚合不同域。
// 样本条目不收用户身份与精确坐标;样本 license_code 为 null,许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface INaturalistEntry {
  id: number; speciesGuess: string; taxonId: number; taxonName: string;
  observedOn: string; qualityGrade: string; placeGuess: string | null; uri: string;
}
export interface INaturalistCatalogDraft {
  source: 'inaturalist-observations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: INaturalistEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const INATURALIST_ENDPOINT = 'https://api.inaturalist.org/v1/observations?taxon_name=Panthera%20leo&per_page=3&order=desc&order_by=created_at';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const QUALITY = new Set(['research', 'needs_id', 'casual']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`inaturalist ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`inaturalist ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`inaturalist ${w} invalid`);
  return v;
}
export function parseINaturalist(jsonText: string, limit = 3): { total: number; entries: INaturalistEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('inaturalist json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('inaturalist entries missing');
  const total = num(r.total_results, 'total_results');
  if (!Number.isInteger(total) || total <= 0) throw new Error('inaturalist total invalid');
  const entries: INaturalistEntry[] = [];
  for (const raw of r.results) {
    const it = rec(raw, 'entry');
    const id = num(it.id, 'id');
    if (!Number.isInteger(id) || id <= 0) throw new Error(`inaturalist id invalid: ${id}`);
    const taxon = rec(it.taxon, 'taxon');
    const taxonId = num(taxon.id, 'taxon.id');
    if (!Number.isInteger(taxonId) || taxonId <= 0) throw new Error('inaturalist taxon id invalid');
    const observedOn = str(it.observed_on, 'observed_on');
    if (!DATE_RE.test(observedOn)) throw new Error('inaturalist observed_on invalid');
    const qualityGrade = str(it.quality_grade, 'quality_grade');
    if (!QUALITY.has(qualityGrade)) throw new Error('inaturalist quality_grade invalid');
    const placeGuess = it.place_guess === null || it.place_guess === undefined ? null : str(it.place_guess, 'place_guess');
    if (entries.length < limit) entries.push({
      id, speciesGuess: str(it.species_guess, 'species_guess'), taxonId,
      taxonName: str(taxon.name, 'taxon.name'), observedOn, qualityGrade, placeGuess,
      uri: str(it.uri, 'uri'),
    });
  }
  return { total, entries };
}
export function verifyINaturalistCatalogDraft(d: INaturalistCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'inaturalist-observations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== INATURALIST_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('taxon_name=Panthera leo')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.taxonId) || e.taxonId <= 0 || e.taxonName !== 'Panthera leo') errors.push(`taxon:${e.id}`);
    if (!DATE_RE.test(e.observedOn) || !QUALITY.has(e.qualityGrade)) errors.push(`fields:${e.id}`);
    if (!e.speciesGuess || !e.uri.startsWith('https://www.inaturalist.org/observations/')) errors.push(`identity:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
