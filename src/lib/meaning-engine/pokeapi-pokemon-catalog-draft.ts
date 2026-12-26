// 意义引擎第九十七门 PokéAPI 宝可梦物种目录草案核（CMD254·liudi-real-s2d9-1225）
// 侦察真抓:pokeapi.co 官方 v2 pokemon API(无 key),limit=3 清单;
// count 1351 为 pokemon 清单口径,样本为清单前三条,非全部宝可梦
// 明细。游戏物种目录域,与 TVmaze 电视剧检索(第九十五/九十六门
// 重复已避)、Deezer 音乐检索、CityBikes 单车网络、Jolpica F1
// 车手不同域。样本只收 id/name(id 由结果 url 尾段解析,url 本身
// 不收),next/previous 不收;许可未核、商用不假设,送判/八维/
// 真读恒 pending,不绕、不取钥匙。
export interface PokeapiPokemonEntry {
  id: number; name: string;
}
export interface PokeapiPokemonCatalogDraft {
  source: 'pokeapi-pokemon'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: PokeapiPokemonEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const POKEAPI_POKEMON_ENDPOINT = 'https://pokeapi.co/api/v2/pokemon?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NAME_RE = /^[a-z0-9-]+$/;
const URL_ID_RE = /\/pokemon\/(\d+)\/$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`pokeapi-pokemon ${w} not object`);
  return v as Record<string, unknown>;
}
export function parsePokeapiPokemon(jsonText: string, limit = 3): { total: number; entries: PokeapiPokemonEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('pokeapi-pokemon json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.count) || (r.count as number) <= 0) throw new Error('pokeapi-pokemon count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('pokeapi-pokemon results missing');
  const entries: PokeapiPokemonEntry[] = [];
  for (const raw of r.results) {
    const s = rec(raw, 'result');
    if (typeof s.name !== 'string' || !NAME_RE.test(s.name)) throw new Error('pokeapi-pokemon name invalid');
    if (typeof s.url !== 'string') throw new Error('pokeapi-pokemon url invalid');
    const m = URL_ID_RE.exec(s.url);
    if (!m) throw new Error('pokeapi-pokemon url id invalid');
    const id = Number(m[1]);
    if (!Number.isInteger(id) || id <= 0) throw new Error('pokeapi-pokemon id invalid');
    if (entries.length < limit) entries.push({ id, name: s.name });
  }
  return { total: r.count as number, entries };
}
export function verifyPokeapiPokemonCatalogDraft(d: PokeapiPokemonCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'pokeapi-pokemon') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== POKEAPI_POKEMON_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('pokemon list')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!NAME_RE.test(e.name)) errors.push(`name:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
