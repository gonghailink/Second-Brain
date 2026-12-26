// 意义引擎第一百一十门 Rick and Morty 角色名录目录草案核
// (CMD254·liudi-real-s1g9-1225)
// 侦察真抓:Rick and Morty API character(无 key),page=1;
// info.count 826 为全部角色口径,样本为第一页前三条,非全部角色明细。
// 动画角色名录域,与 SWAPI 星舰、PokéAPI、OpenDota 英雄、
// Nobel Prize 奖项不同域。
// 样本只收 id/name/status/species/gender,
// 不收 origin/location/image/episode/url/created/type;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Datamuse words 探针 HTTP200 未选、
// CatFact breeds 探针 HTTP200 未选,均未绕。
export interface RickAndMortyCharacterEntry {
  id: number; name: string; status: string; species: string; gender: string;
}
export interface RickAndMortyCharactersCatalogDraft {
  source: 'rickandmorty-characters'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: RickAndMortyCharacterEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const RICKANDMORTY_CHARACTERS_ENDPOINT = 'https://rickandmortyapi.com/api/character/?page=1';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`rickandmorty-characters ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseRickAndMortyCharacters(jsonText: string, limit = 3): { total: number; entries: RickAndMortyCharacterEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('rickandmorty-characters json invalid'); }
  const r = rec(root, 'root');
  const info = rec(r.info, 'info');
  if (!Number.isInteger(info.count) || (info.count as number) <= 0) throw new Error('rickandmorty-characters info.count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('rickandmorty-characters results missing');
  const entries: RickAndMortyCharacterEntry[] = [];
  for (const raw of r.results) {
    const c = rec(raw, 'character');
    if (!Number.isInteger(c.id) || (c.id as number) <= 0) throw new Error('rickandmorty-characters id invalid');
    for (const k of ['name', 'status', 'species', 'gender'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`rickandmorty-characters ${k} invalid`);
    }
    if (entries.length < limit) entries.push({
      id: c.id as number, name: c.name as string, status: c.status as string,
      species: c.species as string, gender: c.gender as string,
    });
  }
  return { total: info.count as number, entries };
}
export function verifyRickAndMortyCharactersCatalogDraft(d: RickAndMortyCharactersCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'rickandmorty-characters') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== RICKANDMORTY_CHARACTERS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Rick and Morty API')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.status) errors.push(`status:${e.id}`);
    if (!e.species) errors.push(`species:${e.id}`);
    if (!e.gender) errors.push(`gender:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
