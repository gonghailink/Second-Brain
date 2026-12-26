// NHL 官方积分榜真读回读校验（CMD254·liudi-real-s3j5-1225）
// 官方端点复抓 HTTP200 58624B，与目录卡同字节；sha 不同
// (35595811…b59d7 vs 目录卡 66ad0bfe…7f850)，因响应含
// standingsDateTimeUtc 时间戳字段每次变化，如实记漂移不冒充全等；
// 样本前三队 EDM/CAR/MIN 战绩积分进失球 match 3/3 无漂移；
// 接口未给总数 totalResults=null 不垫数；样本只收队名/分区/
// 战绩积分进失球，不收 logo/place/home/road/l10/streak 明细。
import type { NhlStandingsCatalogCard } from './nhl-standings-catalog-card';
export interface NhlStandingsReadbackEntry { teamAbbrev: string; points: number; gamesPlayed: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NhlStandingsTrueReadback { source: 'nhl-standings'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; shaDrift: string; trueReadback: 'done'; entries: NhlStandingsReadbackEntry[]; accepted: false; price: null; }
export function validateNhlStandingsTrueReadback(card: NhlStandingsCatalogCard, rb: any): NhlStandingsTrueReadback {
  if (!rb || rb.source !== 'nhl-standings' || rb.trueReadback !== 'done') throw new Error('nhl-standings readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nhl-standings readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 58624 || rb.refetchBytes !== card.bytes || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || rb.refetchSha256 === card.sha256 || !String(rb.shaDrift).includes('standingsDateTimeUtc') || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nhl-standings readback counts');
  rb.entries.forEach((e: any, i: number) => {
    if (e.teamAbbrev !== card.entries[i].teamAbbrev || e.points !== card.entries[i].points || e.gamesPlayed !== card.entries[i].gamesPlayed || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nhl-standings readback entry mismatch ${e.teamAbbrev}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nhl-standings readback accepted/price');
  return rb as NhlStandingsTrueReadback;
}
