// Spaceflight News 真读回读校验（CMD254·liudi-real-s1g3-1225）
// 清单复抓 2891B sha 与目录卡全等、totalResults=279 未漂移
// （count search=climate 查询口径，样本第一页三条非全部文章
// 明细）；逐 id 官方 /v4/articles/{id}/ 真抓 3/3 HTTP200，
// id/title/newsSite/publishedAt/featured 与目录卡 match 3/3；
// 样本不收 authors/url/image_url/summary/launches/events。
import type { SpaceflightArticlesCatalogCard } from './spaceflight-articles-catalog-card';
export interface SpaceflightArticlesReadbackEntry { id: number; title: string; newsSite: string; publishedAt: string; featured: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SpaceflightArticlesTrueReadback { source: 'spaceflight-articles'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: SpaceflightArticlesReadbackEntry[]; accepted: false; price: null; }
export function validateSpaceflightArticlesTrueReadback(card: SpaceflightArticlesCatalogCard, rb: any): SpaceflightArticlesTrueReadback {
  if (!rb || rb.source !== 'spaceflight-articles' || rb.trueReadback !== 'done') throw new Error('spaceflight-articles readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('spaceflight-articles readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 279 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('spaceflight-articles readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.newsSite !== c.newsSite || e.publishedAt !== c.publishedAt || e.featured !== c.featured || 'authors' in e || 'url' in e || 'image_url' in e || 'summary' in e || 'launches' in e || 'events' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`spaceflight-articles readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('spaceflight-articles readback accepted/price');
  return rb as SpaceflightArticlesTrueReadback;
}
