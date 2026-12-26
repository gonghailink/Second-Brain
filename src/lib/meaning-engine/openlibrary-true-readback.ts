// Open Library 真读回读校验（CMD254·liudi-real-s2au-1225）
// 逐 works key 官方 openlibrary.org/works/{id}.json 真抓 3/3
// HTTP200，key/title 与目录卡 match，作者 key 同为
// /authors/OL26320A 并经作者记录核 name=J.R.R. Tolkien；
// editionCount/firstPublishYear 为 search 口径字段、作品记录
// first_publish_date 为版本日期（2001/1972/1999）与首版年
// 1954 口径不同，如实登记 workFirstPublishDate 不藏不垫。
import type { OpenLibraryCatalogCard } from './openlibrary-catalog-card';
export interface OpenLibraryReadbackEntry { key: string; title: string; authorName: string[]; authorKey: string; firstPublishYear: number; editionCount: number; workFirstPublishDate: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface OpenLibraryTrueReadback { source: 'openlibrary'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: OpenLibraryReadbackEntry[]; accepted: false; price: null; }
export function validateOpenLibraryTrueReadback(card: OpenLibraryCatalogCard, rb: any): OpenLibraryTrueReadback {
  if (!rb || rb.source !== 'openlibrary' || rb.trueReadback !== 'done') throw new Error('openlibrary readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('openlibrary readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openlibrary readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.key !== c.key || e.title !== c.title || JSON.stringify(e.authorName) !== JSON.stringify(c.authorName) || e.authorKey !== '/authors/OL26320A' || e.firstPublishYear !== c.firstPublishYear || e.editionCount !== c.editionCount || !e.workFirstPublishDate || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`openlibrary readback entry mismatch ${e.key}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('openlibrary readback accepted/price');
  return rb as OpenLibraryTrueReadback;
}
