// DOAJ 真读回读校验（CMD254·liudi-real-s2bk-1225）
// 逐 id 官方 doaj.org/api/articles/{id} 复抓 3/3 HTTP200
// （2496/1738/3806B），id/title/year/journalTitle/doi
// 与目录卡全字段 match 3/3；totalResults=60686 仍为 total、
// title:climate 查询口径，样本为第一页三条，非全部 DOAJ 文章明细；
// 样本不收作者与摘要。
import type { DoajArticlesCatalogCard } from './doaj-articles-catalog-card';
export interface DoajReadbackEntry { id: string; title: string; year: number; journalTitle: string; doi: string | null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DoajTrueReadback { source: 'doaj-articles'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: DoajReadbackEntry[]; accepted: false; price: null; }
export function validateDoajTrueReadback(card: DoajArticlesCatalogCard, rb: any): DoajTrueReadback {
  if (!rb || rb.source !== 'doaj-articles' || rb.trueReadback !== 'done') throw new Error('doaj readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('doaj readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('doaj readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.year !== c.year || e.journalTitle !== c.journalTitle || e.doi !== c.doi || 'author' in e || 'abstract' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`doaj readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('doaj readback accepted/price');
  return rb as DoajTrueReadback;
}
