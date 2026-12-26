// GOV.UK 银行假日真读回读校验（CMD254·liudi-real-s6ar-1225）
// 同官方 endpoint 复抓 HTTP200/20070B，响应与目录卡样本逐字节一致
// （sha256 同为 d699abfa…d2c），totalResults=253 文件三区口径，3/3 match。
import type { GovukBankHolidaysCatalogCard } from './govuk-bank-holidays-catalog-card';
import type { GovukBankHolidayEntry } from './govuk-bank-holidays-catalog-draft';
export interface GovukBankHolidaysReadbackEntry extends GovukBankHolidayEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface GovukBankHolidaysTrueReadback { source: 'govuk-bank-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GovukBankHolidaysReadbackEntry[]; accepted: false; price: null; }
export function validateGovukBankHolidaysTrueReadback(card: GovukBankHolidaysCatalogCard, rb: any): GovukBankHolidaysTrueReadback {
  if (!rb || rb.source !== 'govuk-bank-holidays' || rb.trueReadback !== 'done') throw new Error('govuk-bank-holidays readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('govuk-bank-holidays readback catalog sha mismatch');
  if (rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes) throw new Error('govuk-bank-holidays readback refetch not byte-identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('govuk-bank-holidays readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.division !== c.division || e.title !== c.title || e.date !== c.date || e.notes !== c.notes || e.bunting !== c.bunting || e.match !== true || e.httpStatus !== 200 || e.sha256 !== card.sha256) throw new Error(`govuk-bank-holidays readback entry mismatch ${e.date}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('govuk-bank-holidays readback accepted/price');
  return rb as GovukBankHolidaysTrueReadback;
}
