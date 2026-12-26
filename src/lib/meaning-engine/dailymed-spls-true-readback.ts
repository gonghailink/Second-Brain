// DailyMed 真读回读校验（CMD254·liudi-real-s3bq-1225）
// 逐 setid 官方 spls.json?setid= 真抓 3/3 HTTP200，全字段与目录卡
// match 3/3；清单复抓 sha 与目录卡全等、totalResults=159025 不变，
// 样本第一页三条非全部标签明细；样本不收标签正文。
import type { DailyMedSplsCatalogCard } from './dailymed-spls-catalog-card';
export interface DailyMedReadbackEntry { setid: string; title: string; publishedDate: string; splVersion: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DailyMedTrueReadback { source: 'dailymed-spls'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: DailyMedReadbackEntry[]; accepted: false; price: null; }
export function validateDailyMedTrueReadback(card: DailyMedSplsCatalogCard, rb: any): DailyMedTrueReadback {
  if (!rb || rb.source !== 'dailymed-spls' || rb.trueReadback !== 'done') throw new Error('dailymed readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('dailymed readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 159025 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('dailymed readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.setid !== c.setid || e.title !== c.title || e.publishedDate !== c.publishedDate || e.splVersion !== c.splVersion || 'labelBody' in e || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`dailymed readback entry mismatch ${e.setid}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('dailymed readback accepted/price');
  return rb as DailyMedTrueReadback;
}
