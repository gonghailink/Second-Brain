// HN 官方检索真读回读校验（CMD254·liudi-real-s2d2-1225）
// 清单复抓 HTTP200 5109B，nbHits 132314->132382 漂移+68 如实记
// （query=climate 查询口径，样本第一页三条非全部帖子明细，复抓 sha
// 因活数漂移与目录卡不同不冒充全等）；逐 objectID 官方 items 真抓
// 3/3 HTTP200，objectID/title/points/numComments/createdAt 与目录卡
// match 3/3；样本不收作者/url/正文。
import type { HnCatalogCard } from './hn-algolia-search-catalog-card';
export interface HnReadbackEntry { objectID: string; title: string; points: number; numComments: number; createdAt: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HnTrueReadback { source: 'hn-algolia-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; totalDrift: number; refetchSha256: string; trueReadback: 'done'; entries: HnReadbackEntry[]; accepted: false; price: null; }
export function validateHnTrueReadback(card: HnCatalogCard, rb: any): HnTrueReadback {
  if (!rb || rb.source !== 'hn-algolia-search' || rb.trueReadback !== 'done') throw new Error('hn readback shape');
  if (rb.catalogSha256 !== card.sha256 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256)) throw new Error('hn readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 132382 || rb.totalDrift !== 68 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hn readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.objectID !== c.objectID || e.title !== c.title || e.points !== c.points || e.numComments !== c.numComments || e.createdAt !== c.createdAt || 'author' in e || 'url' in e || 'story_text' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`hn readback entry mismatch ${e.objectID}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('hn readback accepted/price');
  return rb as HnTrueReadback;
}
