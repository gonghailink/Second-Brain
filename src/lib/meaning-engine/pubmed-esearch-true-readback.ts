// PubMed 文献检索真读回读校验（CMD254·liudi-real-s1d3-1225）
// esearch 清单复抓 555B sha 与目录卡全等、totalResults=396325
// 未漂移（term=climate 查询口径，样本第一页三条 PMID 非全部
// 文献明细）；逐 PMID 官方 esummary 真抓 3/3 HTTP200，uid 与
// 目录卡 pmid match 3/3；样本只收 pmid/title/source/pubdate，
// 不收作者与摘要正文。
import type { PubmedEsearchCatalogCard } from './pubmed-esearch-catalog-card';
export interface PubmedEsearchReadbackEntry { pmid: string; title: string; source: string; pubdate: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PubmedEsearchTrueReadback { source: 'pubmed-esearch'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: PubmedEsearchReadbackEntry[]; accepted: false; price: null; }
export function validatePubmedEsearchTrueReadback(card: PubmedEsearchCatalogCard, rb: any): PubmedEsearchTrueReadback {
  if (!rb || rb.source !== 'pubmed-esearch' || rb.trueReadback !== 'done') throw new Error('pubmed-esearch readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('pubmed-esearch readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 396325 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('pubmed-esearch readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.pmid !== c.pmid || !e.title || !e.source || !e.pubdate || 'authors' in e || 'abstract' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`pubmed-esearch readback entry mismatch ${e.pmid}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('pubmed-esearch readback accepted/price');
  return rb as PubmedEsearchTrueReadback;
}
