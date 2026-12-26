// CDC NCHS 死亡统计真读回读校验（CMD254·liudi-real-s3ac-1225）
// 逐条官方 data.cdc.gov/resource/bi63-dtpu.json?$where=state/year/cause_name
// 真抓，每条恰 1 行，目录卡全字段 match 3/3（末年 2017 陈旧明标）。
import type { CdcMortalityCatalogCard } from './cdc-mortality-catalog-card';
import type { CdcMortalityEntry } from './cdc-mortality-catalog-draft';
export interface CdcReadbackEntry extends CdcMortalityEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface CdcTrueReadback { source: 'cdc-nchs-mortality'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: CdcReadbackEntry[]; accepted: false; price: null; }
export function validateCdcTrueReadback(card: CdcMortalityCatalogCard, rb: any): CdcTrueReadback {
  if (!rb || rb.source !== 'cdc-nchs-mortality' || rb.trueReadback !== 'done') throw new Error('cdc readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('cdc readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cdc readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.year !== c.year || e.cause113 !== c.cause113 || e.causeName !== c.causeName || e.state !== c.state || e.deaths !== c.deaths || e.aadr !== c.aadr || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`cdc readback entry mismatch ${e.causeName}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cdc readback accepted/price');
  return rb as CdcTrueReadback;
}
