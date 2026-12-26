// 意义引擎第一百六十二门 WordPress.org 插件目录草案核
// (CMD254·liudi-real-s3k20-1225)
// 侦察真抓:WordPress.org 官方 Plugins API(无 key),
// query_plugins per_page=3;接口明示 results=80132,
// 明标插件目录查询口径,样本前三条非全部明细。
// CMS 插件注册表域,与既有 npm/PyPI/Mozilla 附加
// 组件等注册表不同源,避重复门 96/138/139/143/145。
// 样本只收 name/slug/version/rating/activeInstalls,
// 不收 description/author/download_link/homepage/
// icons/tags;许可未核、商用不假设,送判/八维/真读
// 恒 pending。候选 Census API 回 Missing Key 须 key、
// REST Countries v3.1 已弃用,均未绕、如实留痕。
export interface WordpressPluginEntry {
  name: string; slug: string; version: string;
  rating: number; activeInstalls: number;
}
export interface WordpressPluginsCatalogDraft {
  source: 'wordpress-plugins'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: WordpressPluginEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WORDPRESS_PLUGINS_ENDPOINT = 'https://api.wordpress.org/plugins/info/1.2/?action=query_plugins&request%5Bper_page%5D=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`wordpress-plugins ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`wordpress-plugins ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`wordpress-plugins ${w} invalid`);
  return v;
}
export function parseWordpressPlugins(jsonText: string, limit = 3): { total: number | null; entries: WordpressPluginEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('wordpress-plugins json invalid'); }
  const r = rec(root, 'root');
  const info = rec(r.info, 'info');
  const total = num(info.results, 'results');
  if (!Array.isArray(r.plugins) || r.plugins.length === 0) throw new Error('wordpress-plugins plugins empty');
  const entries: WordpressPluginEntry[] = [];
  for (const item of r.plugins) {
    const p = rec(item, 'plugin');
    if (entries.length < limit) entries.push({
      name: str(p.name, 'name'),
      slug: str(p.slug, 'slug'),
      version: str(p.version, 'version'),
      rating: num(p.rating, 'rating'),
      activeInstalls: num(p.active_installs, 'active_installs'),
    });
  }
  return { total, entries };
}
export function verifyWordpressPluginsCatalogDraft(d: WordpressPluginsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'wordpress-plugins') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WORDPRESS_PLUGINS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 80132) errors.push('totalResults');
  if (!d.totalResultsScope.includes('80132')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const slugs = new Set(d.entries.map((e) => e.slug));
  if (slugs.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.slug || !e.version || e.rating < 0 || e.activeInstalls < 0) errors.push(`field:${e.slug}`);
    if ('description' in e || 'author' in e || 'download_link' in e || 'homepage' in e || 'icons' in e || 'tags' in e) errors.push(`extra-detail:${e.slug}`);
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
