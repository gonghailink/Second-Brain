// 意义引擎第一百零一门 Mozilla Add-ons 浏览器扩展检索目录草案核
// (CMD254·liudi-real-s1f6-1225)
// 侦察真抓:addons.mozilla.org 官方 v5 addons search API(无 key),
// q=climate&type=extension&page_size=3;count 357 为查询口径,样本为
// 第一页三条,非全部扩展明细。浏览器扩展目录域,与 Dog API 犬种、
// PokéAPI 游戏物种、Frankfurter 货币清单不同域。样本只收
// id/slug/name/type/averageDailyUsers,不收 authors/description/
// current_version/icons;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。候选留痕:SWAPI people 探针 HTTP200 未选、
// Rick and Morty character 探针 HTTP404,均未绕。
export interface MozillaAddonEntry {
  id: number; slug: string; name: string; type: string; averageDailyUsers: number;
}
export interface MozillaAddonsSearchCatalogDraft {
  source: 'mozilla-addons-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: MozillaAddonEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MOZILLA_ADDONS_SEARCH_ENDPOINT = 'https://addons.mozilla.org/api/v5/addons/search/?q=climate&page_size=3&type=extension';
const SHA256_RE = /^[0-9a-f]{64}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`mozilla-addons-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseMozillaAddonsSearch(jsonText: string, limit = 3): { total: number; entries: MozillaAddonEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('mozilla-addons-search json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.count) || (r.count as number) <= 0) throw new Error('mozilla-addons-search count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('mozilla-addons-search results missing');
  const entries: MozillaAddonEntry[] = [];
  for (const raw of r.results) {
    const s = rec(raw, 'addon');
    if (!Number.isInteger(s.id) || (s.id as number) <= 0) throw new Error('mozilla-addons-search id invalid');
    if (typeof s.slug !== 'string' || !SLUG_RE.test(s.slug)) throw new Error('mozilla-addons-search slug invalid');
    const nameObj = typeof s.name === 'string' ? null : rec(s.name, 'name');
    const name = typeof s.name === 'string' ? s.name : nameObj?.['en-US'];
    if (typeof name !== 'string' || name.length === 0) throw new Error('mozilla-addons-search name invalid');
    if (typeof s.type !== 'string' || s.type.length === 0) throw new Error('mozilla-addons-search type invalid');
    if (!Number.isInteger(s.average_daily_users) || (s.average_daily_users as number) < 0) throw new Error('mozilla-addons-search average_daily_users invalid');
    if (entries.length < limit) entries.push({ id: s.id as number, slug: s.slug, name, type: s.type, averageDailyUsers: s.average_daily_users as number });
  }
  return { total: r.count as number, entries };
}
export function verifyMozillaAddonsSearchCatalogDraft(d: MozillaAddonsSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'mozilla-addons-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MOZILLA_ADDONS_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('add-on search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!SLUG_RE.test(e.slug)) errors.push(`slug:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.type) errors.push(`type:${e.id}`);
    if (!Number.isInteger(e.averageDailyUsers) || e.averageDailyUsers < 0) errors.push(`averageDailyUsers:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
