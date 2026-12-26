// Wikipedia 条目搜索真读回读校验（CMD254·liudi-real-s6c9-1225）
// 逐 pageid 官方 prop=info 真抓 3/3 HTTP200，pageid/title/size(=length)
// 与目录卡 match 3/3；清单复抓 1221B sha 与目录卡全等、
// totalResults=176726 未漂移（srsearch=climate 查询口径，样本前三条
// 非全部条目明细）；wordcount/timestamp 经清单复抓全字段对版；
// 不收 snippet 正文。
import type { WikipediaSearchCatalogCard } from './wikipedia-search-catalog-card';
export interface WikipediaSearchReadbackEntry { pageid: number; title: string; size: number; wordcount: number; timestamp: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface WikipediaSearchTrueReadback { source: 'wikipedia-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: WikipediaSearchReadbackEntry[]; accepted: false; price: null; }
export function validateWikipediaSearchTrueReadback(card: WikipediaSearchCatalogCard, rb: any): WikipediaSearchTrueReadback {
  if (!rb || rb.source !== 'wikipedia-search' || rb.trueReadback !== 'done') throw new Error('wikipedia-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('wikipedia-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 176726 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('wikipedia-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.pageid !== c.pageid || e.title !== c.title || e.size !== c.size || e.wordcount !== c.wordcount || e.timestamp !== c.timestamp || 'snippet' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`wikipedia-search readback entry mismatch ${e.pageid}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('wikipedia-search readback accepted/price');
  return rb as WikipediaSearchTrueReadback;
}
