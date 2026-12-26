// 意义引擎第一百六十八门 DEV.to 开发者文章目录
// 草案核(CMD254·liudi-real-s6k29-1225)
// 侦察真抓:DEV.to 官方 API(无 key),
// articles?per_page=3;接口回数组未给总数,
// totalResults=null 不垫数,样本前三非全部明细。
// 开发者文章目录域,与既有 HN Algolia/GitHub/
// GitLab/WordPress 插件不同源,避重复门
// 96/138/139/143/145。样本只收 id/title/
// commentsCount/publicReactionsCount/
// publishedTimestamp,不收 description/正文/
// 作者/url;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选 StackExchange 400
// throttle_violation、OpenAlex 429 限流,
// 均未绕、如实留痕。
export interface DevToArticlesEntry {
  id: number; title: string; commentsCount: number;
  publicReactionsCount: number; publishedTimestamp: string;
}
export interface DevToArticlesCatalogDraft {
  source: 'devto-articles'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DevToArticlesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DEVTO_ARTICLES_ENDPOINT = 'https://dev.to/api/articles?per_page=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDevToArticles(jsonText: string, limit = 3): { total: number | null; entries: DevToArticlesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('devto-articles json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('devto-articles root invalid');
  const entries: DevToArticlesEntry[] = [];
  for (const item of root) {
    if (!item || typeof item !== 'object') throw new Error('devto-articles entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'number' || typeof e.title !== 'string' || !e.title
      || typeof e.comments_count !== 'number'
      || typeof e.public_reactions_count !== 'number'
      || typeof e.published_timestamp !== 'string' || !e.published_timestamp) {
      throw new Error('devto-articles field invalid');
    }
    if (entries.length < limit) {
      entries.push({
        id: e.id, title: e.title, commentsCount: e.comments_count,
        publicReactionsCount: e.public_reactions_count,
        publishedTimestamp: e.published_timestamp,
      });
    }
  }
  return { total: null, entries };
}
export function verifyDevToArticlesCatalogDraft(d: DevToArticlesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'devto-articles') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DEVTO_ARTICLES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('per_page=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || !e.publishedTimestamp) errors.push(`field:${e.id}`);
    if ('description' in e || 'body' in e || 'user' in e || 'url' in e) errors.push(`extra-detail:${e.id}`);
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
