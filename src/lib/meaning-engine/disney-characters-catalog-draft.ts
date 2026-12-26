// 意义引擎第一百九十五门 Disney 角色目录
// 草案核(CMD254·liudi-real-s1m57-1225)
// 侦察真抓:Disney API(无 key),character
// 分页 JSON;info.count=3 为 page-size 口径、
// totalPages=3274,接口未给角色总数字段,
// totalResults=null 不垫数,本次实查返回
// 3 个角色,样本前三非全部明细。迪士尼
// 角色目录域,与既有 rickandmorty-characters、
// swapi-starships、ghibli-films、mangadex-manga
// 等不同源,已查实盘 189 件草案避重,避
// 重复门 96/138/139/143/145/172。候选
// Jikan 连接失败、CheapShark 400、
// Semantic Scholar 429、DBLP 机器人检查、
// OpenBreweryDB 403 均未绕行。样本只收
// id/name,不收 films/tvShows/imageUrl 明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface DisneyCharactersEntry {
  id: number; name: string;
}
export interface DisneyCharactersCatalogDraft {
  source: 'disney-characters'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DisneyCharactersEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DISNEY_CHARACTERS_ENDPOINT = 'https://api.disneyapi.dev/character?pageSize=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDisneyCharacters(payload: unknown, limit = 3): { total: number | null; entries: DisneyCharactersEntry[] } {
  const p = payload as { data?: unknown };
  if (!p || !Array.isArray(p.data) || p.data.length === 0) throw new Error('disney-characters entries empty');
  const entries: DisneyCharactersEntry[] = [];
  for (const item of p.data) {
    const e = item as Record<string, unknown>;
    if (typeof e._id !== 'number' || !Number.isInteger(e._id) || e._id <= 0 || typeof e.name !== 'string' || !e.name) {
      throw new Error('disney-characters field invalid');
    }
    if (entries.length < limit) entries.push({ id: e._id, name: e.name });
  }
  if (entries.length === 0) throw new Error('disney-characters entries empty');
  return { total: null, entries };
}
export function verifyDisneyCharactersCatalogDraft(d: DisneyCharactersCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'disney-characters') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DISNEY_CHARACTERS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('page-size')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name) errors.push(`field:${e.id}`);
    if ('films' in e || 'imageUrl' in e) errors.push(`extra-detail:${e.id}`);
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
