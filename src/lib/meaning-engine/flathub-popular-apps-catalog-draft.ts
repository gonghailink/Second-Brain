// 意义引擎第二百一十四门 Flathub 热门应用目录
// 草案核(CMD254·liudi-real-s2m83-1225)
// 侦察真抓:Flathub API(无 key)
// collection/popular?page=1&per_page=3
// totalHits=3439 为接口给的热门集合总数口径,
// per_page=3 是查询量,样本前三非全部明细。
// Linux 桌面应用目录域,与既有 mozilla-addons-search、
// wordpress-plugins、archlinux-packages 等不同源,
// 已查实盘 207 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 候选留痕:spacex 超时、openverse 429、
// punkapi 空回复、jikan 超时、quotable 空回复、
// le-systeme-solaire 401,均未绕行。
// 样本只收 appId/name/mainCategory,
// 不收 description/icon 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface FlathubPopularAppsEntry {
  appId: string;
  name: string;
  mainCategory: string;
}
export interface FlathubPopularAppsCatalogDraft {
  source: 'flathub-popular-apps'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: FlathubPopularAppsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FLATHUB_POPULAR_APPS_ENDPOINT = 'https://flathub.org/api/v2/collection/popular?page=1&per_page=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseFlathubPopularApps(payload: unknown, limit = 3): { total: number | null; entries: FlathubPopularAppsEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const hits = root?.hits;
  if (!Array.isArray(hits) || hits.length === 0) throw new Error('flathub-popular-apps entries empty');
  const entries: FlathubPopularAppsEntry[] = [];
  for (const item of hits) {
    const r = item as Record<string, unknown>;
    if (typeof r?.app_id !== 'string' || !r.app_id) throw new Error('flathub-popular-apps field invalid');
    if (typeof r?.name !== 'string' || !r.name) throw new Error('flathub-popular-apps field invalid');
    if (typeof r?.main_categories !== 'string' || !r.main_categories) throw new Error('flathub-popular-apps field invalid');
    if (entries.length < limit) entries.push({ appId: r.app_id, name: r.name, mainCategory: r.main_categories });
    else break;
  }
  if (entries.length === 0) throw new Error('flathub-popular-apps entries empty');
  return { total: typeof root?.totalHits === 'number' ? root.totalHits : null, entries };
}
export function verifyFlathubPopularAppsCatalogDraft(d: FlathubPopularAppsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'flathub-popular-apps') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FLATHUB_POPULAR_APPS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 3439) errors.push('totalResults');
  if (!d.totalResultsScope.includes('totalHits')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.appId));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.appId || !e.name || !e.mainCategory) errors.push(`field:${e.appId}`);
    if ('description' in e || 'icon' in e) errors.push(`extra-detail:${e.appId}`);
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
