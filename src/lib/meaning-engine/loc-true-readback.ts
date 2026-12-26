// LOC 真读回读校验（CMD254·liudi-real-s2w-1225）
// 逐条官方 loc.gov item JSON 2/3 + copyright.gov 页 1/3 真抓，
// id/title/date/url/format/accessRestricted 对目录卡 match 3/3，
// contributors/created_published 给机构归属证据（Grey House/US Copyright Office/RAND）。
import type { LocCatalogCard } from './loc-catalog-card';
export interface LocReadbackEntry { id: string; title: string; date: string | null; url: string; originalFormat: string[]; accessRestricted: boolean; contributors: string[]; createdPublished: string[]; institution: string; readbackUrl: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface LocTrueReadback { source: 'loc-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: LocReadbackEntry[]; accepted: false; price: null; }
export function validateLocTrueReadback(card: LocCatalogCard, rb: any): LocTrueReadback {
  if (!rb || rb.source !== 'loc-search' || rb.trueReadback !== 'done') throw new Error('loc readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('loc readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('loc readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.date !== c.date || e.url !== c.url || JSON.stringify(e.originalFormat) !== JSON.stringify(c.originalFormat) || e.accessRestricted !== c.accessRestricted || e.match !== true || e.httpStatus !== 200 || !e.institution || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`loc readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('loc readback accepted/price');
  return rb as LocTrueReadback;
}
