// PLOS 官方检索真读回读校验（CMD254·liudi-real-s2c8-1225）
// 清单复抓 834B sha 与目录卡全等、totalResults=2672 未漂移
// （title:climate 查询口径，样本第一页三条非全部文章明细）；
// 逐 doi 官方 search id 查询真抓 3/3 HTTP200，doi/title/journal/
// publicationDate/articleType 与目录卡 match 3/3；样本不收作者与摘要。
import type { PlosCatalogCard } from './plos-search-catalog-card';
export interface PlosReadbackEntry { doi: string; title: string; journal: string; publicationDate: string; articleType: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PlosTrueReadback { source: 'plos-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: PlosReadbackEntry[]; accepted: false; price: null; }
export function validatePlosTrueReadback(card: PlosCatalogCard, rb: any): PlosTrueReadback {
  if (!rb || rb.source !== 'plos-search' || rb.trueReadback !== 'done') throw new Error('plos-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('plos-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 2672 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('plos-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.doi !== c.doi || e.title !== c.title || e.journal !== c.journal || e.publicationDate !== c.publicationDate || e.articleType !== c.articleType || 'authors' in e || 'abstract' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`plos-search readback entry mismatch ${e.doi}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('plos-search readback accepted/price');
  return rb as PlosTrueReadback;
}
