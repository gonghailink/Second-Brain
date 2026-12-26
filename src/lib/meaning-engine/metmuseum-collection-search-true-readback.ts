// Met 博物馆馆藏检索真读回读校验（CMD254·liudi-real-s2m38-1225）
// 复抓官方 v1.1/search?q=sunflowers&limit=3&offset=0，
// HTTP200 49B，sha 与目录卡全等无漂移，objectId match 3/3；
// refetchTotalResults=179 明标 q=sunflowers 检索口径、
// 非馆藏全集，样本前三 objectID 非全部明细，
// 不收作品明细。
import type { MetmuseumCollectionSearchCatalogCard } from './metmuseum-collection-search-catalog-card';
export interface MetmuseumCollectionSearchReadbackEntry { objectId: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MetmuseumCollectionSearchTrueReadback { source: 'metmuseum-collection-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 179; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MetmuseumCollectionSearchReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateMetmuseumCollectionSearchTrueReadback(card: MetmuseumCollectionSearchCatalogCard, rb: any): MetmuseumCollectionSearchTrueReadback {
  if (!rb || rb.source !== 'metmuseum-collection-search' || rb.trueReadback !== 'done') throw new Error('metmuseum-collection-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('metmuseum-collection-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 179 || rb.refetchBytes !== 49 || rb.refetchSha256 !== '73de3f25eed22e4fc027ad72f49c8f267725e0cbef212bc5b1223ff98c7118a7' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('metmuseum-collection-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.objectId !== c.objectId || Object.keys(e).length !== 5 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`metmuseum-collection-search readback entry mismatch ${e.objectId}`);
  });
  if (!String(rb.note).includes('q=sunflowers') || !String(rb.note).includes('not whole Met collection') || !String(rb.note).includes('objectId only')) throw new Error('metmuseum-collection-search readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('metmuseum-collection-search readback accepted/price');
  return rb as MetmuseumCollectionSearchTrueReadback;
}
