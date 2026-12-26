// 意义引擎第一百九十九门 Chuck Norris 笑话分类目录
// 草案核(CMD254·liudi-real-s2m63-1225)
// 侦察真抓:Chuck Norris API(无 key),jokes/categories
// 裸数组 JSON;接口未给总数字段 totalResults=null 不垫数,
// 本次实查返回 16 个分类,样本前三非全部明细。
// 笑话分类域,与既有 adviceslip-search、
// dictionaryapi-entries、emojihub、poetrydb-authors 等
// 不同源,已查实盘 193 件草案避重,避
// 重复门 96/138/139/143/145/172。样本
// 只收 category,不收笑话正文/icon_url/url 明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface ChucknorrisCategoryEntry {
  category: string;
}
export interface ChucknorrisCategoriesCatalogDraft {
  source: 'chucknorris-categories'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: ChucknorrisCategoryEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CHUCKNORRIS_CATEGORIES_ENDPOINT = 'https://api.chucknorris.io/jokes/categories';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseChucknorrisCategories(payload: unknown, limit = 3): { total: number | null; entries: ChucknorrisCategoryEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('chucknorris-categories entries empty');
  const entries: ChucknorrisCategoryEntry[] = [];
  for (const item of payload) {
    if (typeof item !== 'string' || !item) throw new Error('chucknorris-categories field invalid');
    if (entries.length < limit) entries.push({ category: item });
  }
  if (entries.length === 0) throw new Error('chucknorris-categories entries empty');
  return { total: null, entries };
}
export function verifyChucknorrisCategoriesCatalogDraft(d: ChucknorrisCategoriesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'chucknorris-categories') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CHUCKNORRIS_CATEGORIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('16')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.category));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.category) errors.push(`field:${e.category}`);
    if ('value' in e || 'icon_url' in e || 'url' in e) errors.push(`extra-detail:${e.category}`);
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
