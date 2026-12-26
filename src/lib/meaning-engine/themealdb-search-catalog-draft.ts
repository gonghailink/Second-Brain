// 意义引擎第一百零五门 TheMealDB 食谱检索目录草案核
// (CMD254·liudi-real-s2f3-1225)
// 侦察真抓:TheMealDB 官方 search API(无 key),
// s=chicken;返回 meals 数组长度 25 为查询口径,样本为清单前三条,
// 非全部食谱明细。食谱检索域,与 Open Food Facts 食品成分、
// FSA 卫生评级不同域。样本只收 idMeal/strMeal/strCategory/strArea,
// 不收 strInstructions/strIngredient*/strMeasure*/strMealThumb/strYoutube;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:CatFact breeds 探针 HTTP200 未选(动物犬种域与 Dog API
// 犬种相近)、TheCocktailDB 探针 HTTP200 未选,均未绕。
export interface TheMealDbEntry {
  idMeal: string; strMeal: string; strCategory: string; strArea: string;
}
export interface TheMealDbSearchCatalogDraft {
  source: 'themealdb-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: TheMealDbEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const THEMEALDB_SEARCH_ENDPOINT = 'https://www.themealdb.com/api/json/v1/1/search.php?s=chicken';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^\d+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`themealdb-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseTheMealDbSearch(jsonText: string, limit = 3): { total: number; entries: TheMealDbEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('themealdb-search json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.meals) || r.meals.length === 0) throw new Error('themealdb-search meals missing');
  const entries: TheMealDbEntry[] = [];
  for (const raw of r.meals) {
    const s = rec(raw, 'meal');
    if (typeof s.idMeal !== 'string' || !ID_RE.test(s.idMeal)) throw new Error('themealdb-search idMeal invalid');
    if (typeof s.strMeal !== 'string' || s.strMeal.length === 0) throw new Error('themealdb-search strMeal invalid');
    if (typeof s.strCategory !== 'string' || s.strCategory.length === 0) throw new Error('themealdb-search strCategory invalid');
    if (typeof s.strArea !== 'string' || s.strArea.length === 0) throw new Error('themealdb-search strArea invalid');
    if (entries.length < limit) entries.push({ idMeal: s.idMeal, strMeal: s.strMeal, strCategory: s.strCategory, strArea: s.strArea });
  }
  return { total: r.meals.length, entries };
}
export function verifyTheMealDbSearchCatalogDraft(d: TheMealDbSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'themealdb-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== THEMEALDB_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('TheMealDB meal search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.idMeal));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.idMeal)) errors.push(`idMeal:${e.idMeal}`);
    if (!e.strMeal) errors.push(`strMeal:${e.idMeal}`);
    if (!e.strCategory) errors.push(`strCategory:${e.idMeal}`);
    if (!e.strArea) errors.push(`strArea:${e.idMeal}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
