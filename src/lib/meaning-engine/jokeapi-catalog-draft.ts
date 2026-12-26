// 意义引擎第二百零三门 JokeAPI 笑话目录
// 草案核(CMD254·liudi-real-s6k76-1225)
// 侦察真抓:JokeAPI(无 key),safe-mode
// amount=3;amount 是查询量非全集总数
// totalResults=null 不垫数,样本三条
// 非全部明细。笑话目录域,与既有
// chucknorris-categories、
// adviceslip-search、emojihub 等
// 不同源,已查实盘 197 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 category/type/id,不收
// joke/setup/delivery/flags 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface JokeapiEntry {
  category: string; type: string; id: number;
}
export interface JokeapiCatalogDraft {
  source: 'jokeapi'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: JokeapiEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const JOKEAPI_ENDPOINT = 'https://v2.jokeapi.dev/joke/Any?amount=3&safe-mode';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseJokeapi(payload: unknown, limit = 3): { total: number | null; entries: JokeapiEntry[] } {
  const jokes = (payload as Record<string, unknown>)?.jokes;
  if (!Array.isArray(jokes) || jokes.length === 0) throw new Error('jokeapi entries empty');
  const entries: JokeapiEntry[] = [];
  for (const item of jokes) {
    const e = item as Record<string, unknown>;
    if (typeof e.category !== 'string' || !e.category || typeof e.type !== 'string' || !e.type || typeof e.id !== 'number') {
      throw new Error('jokeapi field invalid');
    }
    if (entries.length < limit) entries.push({ category: e.category, type: e.type, id: e.id });
    else break;
  }
  if (entries.length === 0) throw new Error('jokeapi entries empty');
  return { total: null, entries };
}
export function verifyJokeapiCatalogDraft(d: JokeapiCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'jokeapi') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== JOKEAPI_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('amount=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.category || !e.type || typeof e.id !== 'number') errors.push(`field:${e.id}`);
    if ('joke' in e || 'setup' in e || 'delivery' in e || 'flags' in e) errors.push(`extra-detail:${e.id}`);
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
