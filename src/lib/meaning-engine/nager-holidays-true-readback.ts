// Nager.Date 公共假日真读回读校验（CMD254·liudi-real-s1k1-1225）
// 官方端点复抓 HTTP200 3588B，sha 与目录卡相同、
// 返回数组长度 19（DE 2026 口径），身份 match 3/3 无漂移；
// 样本只收 date/name/localName/global/countyCount，不收 launchYear 明细。
import type { NagerHolidaysCatalogCard } from './nager-holidays-catalog-card';
export interface NagerHolidaysReadbackEntry { date: string; name: string; refetchTotalResults: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NagerHolidaysTrueReadback { source: 'nager-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NagerHolidaysReadbackEntry[]; accepted: false; price: null; }
export function validateNagerHolidaysTrueReadback(card: NagerHolidaysCatalogCard, rb: any): NagerHolidaysTrueReadback {
  if (!rb || rb.source !== 'nager-holidays' || rb.trueReadback !== 'done') throw new Error('nager-holidays readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nager-holidays readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 19 || rb.refetchBytes !== 3588 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nager-holidays readback counts');
  rb.entries.forEach((e: any, i: number) => {
    if (e.date !== card.entries[i].date || e.name !== card.entries[i].name || e.refetchTotalResults !== 19 || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nager-holidays readback entry mismatch ${e.date}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nager-holidays readback accepted/price');
  return rb as NagerHolidaysTrueReadback;
}
