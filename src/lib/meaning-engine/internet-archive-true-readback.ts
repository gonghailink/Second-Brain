// Internet Archive 真读回读校验（CMD254·liudi-real-s1bl-1225）
// 逐 identifier 官方 archive.org/metadata/{identifier} 复抓 3/3 HTTP200，
// identifier/title 与目录卡全字段 match 3/3，年份由 metadata.date 年份段
// 对版 2021（metadata.year 本身为空，如实保留）；mediatype=texts、
// language=eng 与查询口径一致；licenseurl/rights 均为空（无声明许可）。
// totalResults=26095808 仍为 response.numFound 查询口径，样本第一页三条，
// 非全部档案明细；样本不收 uploader 等个人字段。
import type { InternetArchiveCatalogCard } from './internet-archive-catalog-card';
export interface InternetArchiveReadbackEntry { identifier: string; title: string; year: number; date: string; mediatype: string; language: string; licenseurl: null; rights: null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface InternetArchiveTrueReadback { source: 'internet-archive'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: InternetArchiveReadbackEntry[]; accepted: false; price: null; }
export function validateInternetArchiveTrueReadback(card: InternetArchiveCatalogCard, rb: any): InternetArchiveTrueReadback {
  if (!rb || rb.source !== 'internet-archive' || rb.trueReadback !== 'done') throw new Error('internet-archive readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('internet-archive readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('internet-archive readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.identifier !== c.identifier || e.title !== c.title || e.year !== c.year || !String(e.date).startsWith(`${c.year}-`) || e.mediatype !== 'texts' || e.language !== 'eng' || e.licenseurl !== null || e.rights !== null || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`internet-archive readback entry mismatch ${e.identifier}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('internet-archive readback accepted/price');
  return rb as InternetArchiveTrueReadback;
}
