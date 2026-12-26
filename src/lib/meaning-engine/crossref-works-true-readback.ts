// Crossref 第一百三十八门真读回读校验（CMD254·liudi-real-s1k5-1225）
// 官方端点同查询复抓 HTTP200 1147B，sha 与目录卡全等
// (deeec46b…a2a76)，无漂移；样本前三 DOI/title/publisher/type
// match 3/3；totalResults=190313637 保留接口给数
// message.total-results 口径复核一致，非垫数；样本只收
// doi/title/publisher/type，不收 abstract/author 明细。
import type { CrossrefWorksCatalogCard } from './crossref-works-catalog-card';
export interface CrossrefWorksReadbackEntry { doi: string; title: string; publisher: string; type: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CrossrefWorksTrueReadback { source: 'crossref-works'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: CrossrefWorksReadbackEntry[]; accepted: false; price: null; }
export function validateCrossrefWorksTrueReadback(card: CrossrefWorksCatalogCard, rb: any): CrossrefWorksTrueReadback {
  if (!rb || rb.source !== 'crossref-works' || rb.trueReadback !== 'done') throw new Error('crossref-works readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('crossref-works readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== card.totalResults || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('crossref-works readback counts');
  rb.entries.forEach((e: any, i: number) => {
    if (e.doi !== card.entries[i].doi || e.title !== card.entries[i].title || e.publisher !== card.entries[i].publisher || e.type !== card.entries[i].type || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`crossref-works readback entry mismatch ${e.doi}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('crossref-works readback accepted/price');
  return rb as CrossrefWorksTrueReadback;
}
