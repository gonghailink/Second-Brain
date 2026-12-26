// 意义引擎第四十四门 Wikimedia Pageviews 目录草案核（CMD254·liudi-real-s3ay-1225）
// 侦察真抓:wikimedia.org 官方 Pageviews API(Wikimedia Foundation,无 key),
// /api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/12/23;
// articles 共 1000 条为 en.wikipedia 2026-12-23 单日 top 清单口径,
// 非全部维基页面/全部阅读量。维基百科阅读量域,与前四十三门(至 CoinGecko 加密资产价格)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface WikimediaPageviewsEntry {
  article: string; views: number; rank: number;
}
export interface WikimediaPageviewsCatalogDraft {
  source: 'wikimedia-pageviews'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: WikimediaPageviewsEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WIKIMEDIA_PAGEVIEWS_ENDPOINT = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/12/23';
export const WIKIMEDIA_PAGEVIEWS_TOTAL = 1000;
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`wikimedia-pageviews ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseWikimediaPageviews(jsonText: string, limit = 3): { total: number; entries: WikimediaPageviewsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('wikimedia-pageviews json invalid'); }
  const o = rec(root, 'root');
  if (!Array.isArray(o.items) || o.items.length !== 1) throw new Error('wikimedia-pageviews items invalid');
  const item = rec(o.items[0], 'items[]');
  if (item.project !== 'en.wikipedia' || item.access !== 'all-access') throw new Error('wikimedia-pageviews project/access invalid');
  if (item.year !== '2026' || item.month !== '12' || item.day !== '23') throw new Error('wikimedia-pageviews date invalid');
  if (!Array.isArray(item.articles) || item.articles.length === 0) throw new Error('wikimedia-pageviews articles missing');
  const seen = new Set<string>(); const entries: WikimediaPageviewsEntry[] = [];
  for (const raw of item.articles) {
    const it = rec(raw, 'articles[]');
    if (typeof it.article !== 'string' || it.article.length === 0) throw new Error('wikimedia-pageviews article invalid');
    if (seen.has(it.article)) throw new Error(`wikimedia-pageviews entry duplicate: ${it.article}`);
    seen.add(it.article);
    if (typeof it.views !== 'number' || !Number.isInteger(it.views) || it.views <= 0) throw new Error('wikimedia-pageviews views invalid');
    if (typeof it.rank !== 'number' || !Number.isInteger(it.rank) || it.rank <= 0) throw new Error('wikimedia-pageviews rank invalid');
    if (entries.length < limit) entries.push({ article: it.article, views: it.views, rank: it.rank });
  }
  return { total: item.articles.length, entries };
}
export function verifyWikimediaPageviewsCatalogDraft(d: WikimediaPageviewsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'wikimedia-pageviews') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WIKIMEDIA_PAGEVIEWS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== WIKIMEDIA_PAGEVIEWS_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('en.wikipedia')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.article));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.article) errors.push('article');
    if (!Number.isInteger(e.views) || e.views <= 0) errors.push(`views:${e.article}`);
    if (!Number.isInteger(e.rank) || e.rank <= 0) errors.push(`rank:${e.article}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
