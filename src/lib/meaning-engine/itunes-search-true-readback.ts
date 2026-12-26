// Apple iTunes Search 真读回读校验（CMD254·liudi-real-s6an-1225）
// 逐 trackId 官方 itunes.apple.com/lookup?id= 真抓，目录卡全字段 match 3/3。
import type { ItunesSearchCatalogCard } from './itunes-search-catalog-card';
import type { ItunesSearchEntry } from './itunes-search-catalog-draft';
export interface ItunesSearchReadbackEntry extends ItunesSearchEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface ItunesSearchTrueReadback { source: 'apple-itunes-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: ItunesSearchReadbackEntry[]; accepted: false; price: null; }
export function validateItunesSearchTrueReadback(card: ItunesSearchCatalogCard, rb: any): ItunesSearchTrueReadback {
  if (!rb || rb.source !== 'apple-itunes-search' || rb.trueReadback !== 'done') throw new Error('itunes-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('itunes-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('itunes-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.trackId !== c.trackId || e.trackName !== c.trackName || e.artistName !== c.artistName || e.collectionName !== c.collectionName || e.kind !== c.kind || e.primaryGenreName !== c.primaryGenreName || e.releaseDate !== c.releaseDate || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`itunes-search readback entry mismatch ${e.trackId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('itunes-search readback accepted/price');
  return rb as ItunesSearchTrueReadback;
}
