// PoetryDB 诗人目录真读回读校验（CMD254·liudi-real-s2k1-1225）
// 官方端点复抓 HTTP200 3053B，sha 与目录卡相同、
// authors 数组长度 129，身份 match 3/3 无漂移；
// 样本只收 authorName，不收诗作明细。
import type { PoetryDbAuthorsCatalogCard } from './poetrydb-authors-catalog-card';
export interface PoetryDbAuthorsReadbackEntry { authorName: string; refetchTotalResults: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PoetryDbAuthorsTrueReadback { source: 'poetrydb-authors'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: PoetryDbAuthorsReadbackEntry[]; accepted: false; price: null; }
export function validatePoetryDbAuthorsTrueReadback(card: PoetryDbAuthorsCatalogCard, rb: any): PoetryDbAuthorsTrueReadback {
  if (!rb || rb.source !== 'poetrydb-authors' || rb.trueReadback !== 'done') throw new Error('poetrydb-authors readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('poetrydb-authors readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 129 || rb.refetchBytes !== 3053 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('poetrydb-authors readback counts');
  rb.entries.forEach((e: any, i: number) => {
    if (e.authorName !== card.entries[i].authorName || e.refetchTotalResults !== 129 || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`poetrydb-authors readback entry mismatch ${e.authorName}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('poetrydb-authors readback accepted/price');
  return rb as PoetryDbAuthorsTrueReadback;
}
