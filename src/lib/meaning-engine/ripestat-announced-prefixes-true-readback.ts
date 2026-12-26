// RIPEstat 公告前缀真读回读校验（CMD254·liudi-real-s1az-1225）
// 同官方 endpoint 复抓 HTTP200/1566B，prefix/timelineStart/
// timelineEnd 与目录卡全字段 match 3/3，refetch total=8
// (resource=AS3333 查询口径)；公告为抓取时刻快照，漂移须登记。
import type { RipestatCatalogCard } from './ripestat-announced-prefixes-catalog-card';
export interface RipestatReadbackEntry { prefix: string; timelineStart: string; timelineEnd: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface RipestatTrueReadback { source: 'ripestat-announced-prefixes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; trueReadback: 'done'; entries: RipestatReadbackEntry[]; accepted: false; price: null; }
export function validateRipestatTrueReadback(card: RipestatCatalogCard, rb: any): RipestatTrueReadback {
  if (!rb || rb.source !== 'ripestat-announced-prefixes' || rb.trueReadback !== 'done') throw new Error('ripestat readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ripestat readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== card.totalResults || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ripestat readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.prefix !== c.prefix || e.timelineStart !== c.timelineStart || e.timelineEnd !== c.timelineEnd || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`ripestat readback entry mismatch ${e.prefix}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ripestat readback accepted/price');
  return rb as RipestatTrueReadback;
}
