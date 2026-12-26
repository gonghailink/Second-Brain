// DEV.to 开发者文章目录真读回读校验（CMD254·liudi-real-s6k31-1225）
// 复抓官方 API articles?per_page=3，HTTP200 7189B，sha 与目录卡
// 全等无漂移；id/title/commentsCount/publicReactionsCount/
// publishedTimestamp match 3/3。totalResults=null 接口回数组未给
// 总数不垫数、非 DEV.to 全集，样本前三非全部明细，不收
// description/正文/作者/url。
import type { DevToArticlesCatalogCard } from './devto-articles-catalog-card';
export interface DevToArticlesReadbackEntry { id: number; title: string; commentsCount: number; publicReactionsCount: number; publishedTimestamp: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DevToArticlesTrueReadback { source: 'devto-articles'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DevToArticlesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDevToArticlesTrueReadback(card: DevToArticlesCatalogCard, rb: any): DevToArticlesTrueReadback {
  if (!rb || rb.source !== 'devto-articles' || rb.trueReadback !== 'done') throw new Error('devto-articles readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('devto-articles readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 7189 || rb.refetchSha256 !== 'f0a341b7b9a0cdcec122203619234eabbd22dba86ca1f9c916ecc2b5e5e93102' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('devto-articles readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.commentsCount !== c.commentsCount || e.publicReactionsCount !== c.publicReactionsCount || e.publishedTimestamp !== c.publishedTimestamp || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`devto-articles readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not DEV.to whole set')) throw new Error('devto-articles readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('devto-articles readback accepted/price');
  return rb as DevToArticlesTrueReadback;
}
