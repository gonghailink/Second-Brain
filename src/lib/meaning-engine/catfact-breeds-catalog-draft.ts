// 意义引擎第一百一十四门 CatFact 猫品种目录草案核
// (CMD254·liudi-real-s1h4-1225)
// 侦察真抓:CatFact breeds API(无 key),limit=3;
// total 98 为全部猫品种口径,样本为第一页前三条,非全部品种明细。
// 猫品种目录域,与 Dog API 犬种、GBIF/OBIS 物种出现、
// WoRMS 海洋物种名录不同域。
// 样本只收 breed/country/origin/coat/pattern,不收分页 links;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:TheCocktailDB search 探针 HTTP200 未选、
// Open-Meteo geocoding 探针 HTTP200 未选,均未绕。
export interface CatFactBreedEntry {
  breed: string; country: string; origin: string; coat: string; pattern: string;
}
export interface CatFactBreedsCatalogDraft {
  source: 'catfact-breeds'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CatFactBreedEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CATFACT_BREEDS_ENDPOINT = 'https://catfact.ninja/breeds?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`catfact-breeds ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseCatFactBreeds(jsonText: string, limit = 3): { total: number; entries: CatFactBreedEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('catfact-breeds json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.total) || (r.total as number) <= 0) throw new Error('catfact-breeds total invalid');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('catfact-breeds data missing');
  const entries: CatFactBreedEntry[] = [];
  for (const raw of r.data) {
    const c = rec(raw, 'breed');
    for (const k of ['breed', 'country', 'origin', 'coat', 'pattern'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`catfact-breeds ${k} invalid`);
    }
    if (entries.length < limit) entries.push({
      breed: c.breed as string, country: c.country as string, origin: c.origin as string,
      coat: c.coat as string, pattern: c.pattern as string,
    });
  }
  return { total: r.total as number, entries };
}
export function verifyCatFactBreedsCatalogDraft(d: CatFactBreedsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'catfact-breeds') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CATFACT_BREEDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('CatFact')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const breeds = new Set(d.entries.map((e) => e.breed));
  if (breeds.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.breed) errors.push(`breed:${e.breed}`);
    if (!e.country) errors.push(`country:${e.breed}`);
    if (!e.origin) errors.push(`origin:${e.breed}`);
    if (!e.coat) errors.push(`coat:${e.breed}`);
    if (!e.pattern) errors.push(`pattern:${e.breed}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
