// 意义引擎第一百零七门 SWAPI 星舰检索目录草案核
// (CMD254·liudi-real-s1g5-1225)
// 侦察真抓:SWAPI starships search API(无 key),search=star;
// count 15 为查询口径,样本为第一页前三条,非全部星舰明细。
// 科幻星舰目录域,与 PokéAPI、MLB、Jolpica F1、Dog API 不同域。
// 样本只收 id/name/model/manufacturer/starshipClass/hyperdriveRating,
// 不收 pilots/films/cost/crew/passengers;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:RubyGems search 探针 HTTP200 未选、CatFact breeds
// 探针 HTTP200 未选,均未绕。
export interface SwapiStarshipEntry {
  id: string; name: string; model: string; manufacturer: string;
  starshipClass: string; hyperdriveRating: string;
}
export interface SwapiStarshipsCatalogDraft {
  source: 'swapi-starships'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: SwapiStarshipEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SWAPI_STARSHIPS_ENDPOINT = 'https://swapi.dev/api/starships/?search=star';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`swapi-starships ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseSwapiStarships(jsonText: string, limit = 3): { total: number; entries: SwapiStarshipEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('swapi-starships json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.count) || (r.count as number) <= 0) throw new Error('swapi-starships count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('swapi-starships results missing');
  const entries: SwapiStarshipEntry[] = [];
  for (const raw of r.results) {
    const s = rec(raw, 'result');
    for (const k of ['name', 'model', 'manufacturer', 'starship_class', 'hyperdrive_rating', 'url'] as const) {
      if (typeof s[k] !== 'string' || (s[k] as string).length === 0) throw new Error(`swapi-starships ${k} invalid`);
    }
    const m = /^https:\/\/swapi\.dev\/api\/starships\/(\d+)\/$/.exec(s.url as string);
    if (!m) throw new Error('swapi-starships url invalid');
    if (entries.length < limit) entries.push({
      id: m[1], name: s.name as string, model: s.model as string,
      manufacturer: s.manufacturer as string, starshipClass: s.starship_class as string,
      hyperdriveRating: s.hyperdrive_rating as string,
    });
  }
  return { total: r.count as number, entries };
}
export function verifySwapiStarshipsCatalogDraft(d: SwapiStarshipsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'swapi-starships') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SWAPI_STARSHIPS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('SWAPI starships search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^\d+$/.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.model) errors.push(`model:${e.id}`);
    if (!e.manufacturer) errors.push(`manufacturer:${e.id}`);
    if (!e.starshipClass) errors.push(`starshipClass:${e.id}`);
    if (!e.hyperdriveRating) errors.push(`hyperdriveRating:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
