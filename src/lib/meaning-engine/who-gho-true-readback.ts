// WHO GHO 真读回读校验（CMD254·liudi-real-s1af-1225）
// 逐 IndicatorCode 官方 ghoapi.azureedge.net/api/Indicator?$filter 真抓，
// 目录卡全字段 match 3/3；2/3 指标源内明标 Archived 不冒充现行。
import type { WhoGhoCatalogCard } from './who-gho-catalog-card';
import type { WhoGhoEntry } from './who-gho-catalog-draft';
export interface WhoGhoReadbackEntry extends WhoGhoEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface WhoGhoTrueReadback { source: 'who-gho'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: WhoGhoReadbackEntry[]; accepted: false; price: null; }
export function validateWhoGhoTrueReadback(card: WhoGhoCatalogCard, rb: any): WhoGhoTrueReadback {
  if (!rb || rb.source !== 'who-gho' || rb.trueReadback !== 'done') throw new Error('who-gho readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('who-gho readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('who-gho readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.indicatorCode !== c.indicatorCode || e.indicatorName !== c.indicatorName || e.language !== c.language || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`who-gho readback entry mismatch ${e.indicatorCode}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('who-gho readback accepted/price');
  return rb as WhoGhoTrueReadback;
}
