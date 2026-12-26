// bioRxiv 预印本真读回读校验（CMD254·liudi-real-s1j2-1225）
// 官方端点复抓 HTTP200 65053B sha 与目录卡全等、
// totalResults=1016（messages.total 区间全部版本口径）未漂移；
// 前三条 doi/title/date/category/version/licenseCode
// 与目录卡 match 3/3；样本不收 authors/abstract/
// corresponding 作者与机构等个人明细。
import type { BiorxivPreprintsCatalogCard } from './biorxiv-preprints-catalog-card';
export interface BiorxivPreprintsReadbackEntry { doi: string; title: string; date: string; category: string; version: number; licenseCode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface BiorxivPreprintsTrueReadback { source: 'biorxiv-preprints'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: BiorxivPreprintsReadbackEntry[]; accepted: false; price: null; }
export function validateBiorxivPreprintsTrueReadback(card: BiorxivPreprintsCatalogCard, rb: any): BiorxivPreprintsTrueReadback {
  if (!rb || rb.source !== 'biorxiv-preprints' || rb.trueReadback !== 'done') throw new Error('biorxiv-preprints readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('biorxiv-preprints readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== card.totalResults || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('biorxiv-preprints readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.doi !== c.doi || e.title !== c.title || e.date !== c.date || e.category !== c.category || e.version !== c.version || e.licenseCode !== c.licenseCode || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`biorxiv-preprints readback entry mismatch ${e.doi}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('biorxiv-preprints readback accepted/price');
  return rb as BiorxivPreprintsTrueReadback;
}
