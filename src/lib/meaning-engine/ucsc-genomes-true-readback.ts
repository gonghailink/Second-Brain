// UCSC 基因组装配目录真读回读校验（CMD254·liudi-real-s2m22-1225）
// 复抓官方端点 list/ucscGenomes，HTTP200 100236B 同字节，
// ucscGenomes 映射全等，漂移仅 downloadTime/downloadTimeStamp；
// 身份 assembly/organism/scientificName/taxId/active match 3/3。
// totalResults=239 为响应映射计数口径，样本前三条非全部明细，
// 不收 nibPath/defaultPos/htmlPath/sourceName/orderKey/description。
import type { UcscGenomesCatalogCard } from './ucsc-genomes-catalog-card';
export interface UcscGenomesReadbackEntry { assembly: string; organism: string; scientificName: string; taxId: number; active: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface UcscGenomesTrueReadback { source: 'ucsc-genomes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: UcscGenomesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateUcscGenomesTrueReadback(card: UcscGenomesCatalogCard, rb: any): UcscGenomesTrueReadback {
  if (!rb || rb.source !== 'ucsc-genomes' || rb.trueReadback !== 'done') throw new Error('ucsc-genomes readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ucsc-genomes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 239 || rb.refetchBytes !== 100236 || rb.refetchSha256 !== '50988a3bec91f95af2b48e25c5b263025a524689cbfc8ec3746fb05d0fb3d6c8' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ucsc-genomes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.assembly !== c.assembly || e.organism !== c.organism || e.scientificName !== c.scientificName || e.taxId !== c.taxId || e.active !== c.active || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`ucsc-genomes readback entry mismatch ${e.assembly}`);
  });
  if (!String(rb.note).includes('totalResults=239') || !String(rb.note).includes('drift only downloadTime') || !String(rb.note).includes('not all detailed')) throw new Error('ucsc-genomes readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('ucsc-genomes readback accepted/price');
  return rb as UcscGenomesTrueReadback;
}
