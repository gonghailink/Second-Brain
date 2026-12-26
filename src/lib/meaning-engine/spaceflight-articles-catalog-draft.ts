// 意义引擎第一百零四门 Spaceflight News 文章检索目录草案核
// (CMD254·liudi-real-s1g1-1225)
// 侦察真抓:Spaceflight News API v4 articles(无 key),
// search=climate&limit=3;count 279 为查询口径,样本为第一页三条,
// 非全部文章明细。航天新闻聚合域,与 NASA 图片、JPL 近地天体、
// HN 新闻检索不同域。样本只收 id/title/newsSite/publishedAt/featured,
// 不收 authors/url/image_url/summary/launches/events;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:TheMealDB 探针 HTTP200 未选、data.europa.eu 探针
// HTTP400 未选,均未绕。
export interface SpaceflightArticleEntry {
  id: number; title: string; newsSite: string; publishedAt: string; featured: boolean;
}
export interface SpaceflightArticlesCatalogDraft {
  source: 'spaceflight-articles'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: SpaceflightArticleEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SPACEFLIGHT_ARTICLES_ENDPOINT = 'https://api.spaceflightnewsapi.net/v4/articles/?limit=3&search=climate';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`spaceflight-articles ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseSpaceflightArticles(jsonText: string, limit = 3): { total: number; entries: SpaceflightArticleEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('spaceflight-articles json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.count) || (r.count as number) <= 0) throw new Error('spaceflight-articles count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('spaceflight-articles results missing');
  const entries: SpaceflightArticleEntry[] = [];
  for (const raw of r.results) {
    const s = rec(raw, 'article');
    if (!Number.isInteger(s.id) || (s.id as number) <= 0) throw new Error('spaceflight-articles id invalid');
    if (typeof s.title !== 'string' || s.title.length === 0) throw new Error('spaceflight-articles title invalid');
    if (typeof s.news_site !== 'string' || s.news_site.length === 0) throw new Error('spaceflight-articles news_site invalid');
    if (typeof s.published_at !== 'string' || Number.isNaN(Date.parse(s.published_at))) throw new Error('spaceflight-articles published_at invalid');
    if (typeof s.featured !== 'boolean') throw new Error('spaceflight-articles featured invalid');
    if (entries.length < limit) entries.push({ id: s.id as number, title: s.title, newsSite: s.news_site, publishedAt: s.published_at, featured: s.featured });
  }
  return { total: r.count as number, entries };
}
export function verifySpaceflightArticlesCatalogDraft(d: SpaceflightArticlesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'spaceflight-articles') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SPACEFLIGHT_ARTICLES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Spaceflight News article search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!e.newsSite) errors.push(`newsSite:${e.id}`);
    if (Number.isNaN(Date.parse(e.publishedAt))) errors.push(`publishedAt:${e.id}`);
    if (typeof e.featured !== 'boolean') errors.push(`featured:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
