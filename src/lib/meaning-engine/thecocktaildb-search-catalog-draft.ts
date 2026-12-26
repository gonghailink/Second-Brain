// 意义引擎第一百一十五门 TheCocktailDB 鸡尾酒检索目录草案核
// (CMD254·liudi-real-s3h1-1225)
// 侦察真抓:TheCocktailDB search API(无 key),s=margarita;
// drinks 数组 6 为 s=margarita 查询口径,样本为返回清单前三条,
// 非全部鸡尾酒明细。鸡尾酒配方目录域,与 TheMealDB 食谱、
// Open Food Facts 食品、Deezer 音乐检索不同域。
// 样本只收 idDrink/name/category/alcoholic/glass,
// 不收 instructions/ingredients/measures/thumb;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Open-Meteo geocoding 探针 HTTP200 未选、
// Open Brewery DB 探针 HTTP403 未选,均未绕。
export interface TheCocktailDbEntry {
  idDrink: string; name: string; category: string; alcoholic: string; glass: string;
}
export interface TheCocktailDbSearchCatalogDraft {
  source: 'thecocktaildb-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: TheCocktailDbEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const THECOCKTAILDB_SEARCH_ENDPOINT = 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=margarita';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`thecocktaildb-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseTheCocktailDbSearch(jsonText: string, limit = 3): { total: number; entries: TheCocktailDbEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('thecocktaildb-search json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.drinks) || r.drinks.length === 0) throw new Error('thecocktaildb-search drinks missing');
  const entries: TheCocktailDbEntry[] = [];
  for (const raw of r.drinks) {
    const c = rec(raw, 'drink');
    for (const k of ['idDrink', 'strDrink', 'strCategory', 'strAlcoholic', 'strGlass'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`thecocktaildb-search ${k} invalid`);
    }
    if (entries.length < limit) entries.push({
      idDrink: c.idDrink as string, name: c.strDrink as string, category: c.strCategory as string,
      alcoholic: c.strAlcoholic as string, glass: c.strGlass as string,
    });
  }
  return { total: r.drinks.length, entries };
}
export function verifyTheCocktailDbSearchCatalogDraft(d: TheCocktailDbSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'thecocktaildb-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== THECOCKTAILDB_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('TheCocktailDB')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.idDrink));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^\d+$/.test(e.idDrink)) errors.push(`idDrink:${e.idDrink}`);
    if (!e.name) errors.push(`name:${e.idDrink}`);
    if (!e.category) errors.push(`category:${e.idDrink}`);
    if (!e.alcoholic) errors.push(`alcoholic:${e.idDrink}`);
    if (!e.glass) errors.push(`glass:${e.idDrink}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
