// MetaCPAN 发布搜索真读回读校验（CMD254·liudi-real-s2m10-1225）
// 复抓官方端点 fastapi /v1/release/_search?q=distribution:Moose&size=3
// HTTP200 52215B（目录卡 52211B 漂移 4B 如实记），身份
// distribution/version/date/author/license/status/maturity match 3/3；
// totalResults=293 为 hits.total 查询命中口径非 CPAN 全集。
import type { MetacpanCatalogCard } from './metacpan-releases-catalog-card';
export interface MetacpanReadbackEntry { distribution: string; version: string; date: string; author: string; license: string[]; status: string; maturity: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MetacpanTrueReadback { source: 'metacpan-releases'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MetacpanReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateMetacpanTrueReadback(card: MetacpanCatalogCard, rb: any): MetacpanTrueReadback {
  if (!rb || rb.source !== 'metacpan-releases' || rb.trueReadback !== 'done') throw new Error('metacpan readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('metacpan readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 293 || rb.refetchBytes !== 52215 || rb.refetchSha256 !== 'baf45fe38c7054c78d006c6b9c2ff866200947d3755566ad76cc18bfbdcecec1' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('metacpan readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.distribution !== c.distribution || e.version !== c.version || e.date !== c.date || e.author !== c.author || JSON.stringify(e.license) !== JSON.stringify(c.license) || e.status !== c.status || e.maturity !== c.maturity || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`metacpan readback entry mismatch ${e.distribution}@${e.version}`);
  });
  if (!String(rb.note).includes('totalResults=293') || !String(rb.note).includes('not CPAN full set')) throw new Error('metacpan readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('metacpan readback accepted/price');
  return rb as MetacpanTrueReadback;
}
