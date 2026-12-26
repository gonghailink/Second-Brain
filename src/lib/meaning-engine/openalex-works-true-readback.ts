// OpenAlex 作品目录 真读回读校验（CMD254·liudi-real-s2m77-1225）
// 复抓 api.openalex.org works?per-page=3&select=id,title,publication_year
// HTTP200 1199B 与目录卡同字节，sha256 漂移仅
// meta.db_response_time_ms 活字段，id/title/publicationYear
// match 3/3。meta.count=301454250 为接口作品总数口径，
// per-page=3 是查询量，works 查询口径非 OpenAlex 全集明细，
// 不收 authorships/abstract 明细。
import type { OpenalexWorksCatalogCard } from './openalex-works-catalog-card';
export interface OpenalexWorksReadbackEntry { id: string; publicationYear: number; httpStatus: number; match: boolean; }
export interface OpenalexWorksTrueReadback { source: 'openalex-works'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OpenalexWorksReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateOpenalexWorksTrueReadback(card: OpenalexWorksCatalogCard, rb: any): OpenalexWorksTrueReadback {
  if (!rb || rb.source !== 'openalex-works' || rb.trueReadback !== 'done') throw new Error('openalex-works readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('openalex-works readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 301454250 || rb.refetchBytes !== 1199 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openalex-works readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.publicationYear !== c.publicationYear || Object.keys(e).length !== 4 || e.match !== true || e.httpStatus !== 200) throw new Error(`openalex-works readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('works query scope') || !String(rb.note).includes('not whole OpenAlex') || !String(rb.note).includes('db_response_time_ms') || !String(rb.note).includes('authorships/abstract detail excluded')) throw new Error('openalex-works readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('openalex-works readback accepted/price');
  return rb as OpenalexWorksTrueReadback;
}
