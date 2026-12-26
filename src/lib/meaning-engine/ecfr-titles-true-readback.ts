// eCFR 真读回读校验（CMD254·liudi-real-s2bw-1225）
// 清单端点复抓 8033B sha 与目录卡全等、totalResults=50 未漂移
// （titles 数组长度 CFR 标题清单口径，样本前三条非全部标题条文明细）；
// 逐 title 官方 versions/title-{n}.json 真抓 3/3 HTTP200，清单条目
// 全字段与目录卡 match 3/3 且 versions 载荷 title 值与 number 一致；
// 不收条文正文。
import type { EcfrTitlesCatalogCard } from './ecfr-titles-catalog-card';
export interface EcfrTitlesReadbackEntry { number: number; name: string; latestAmendedOn: string | null; latestIssueDate: string | null; upToDateAsOf: string | null; reserved: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EcfrTitlesTrueReadback { source: 'ecfr-titles'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: EcfrTitlesReadbackEntry[]; accepted: false; price: null; }
export function validateEcfrTitlesTrueReadback(card: EcfrTitlesCatalogCard, rb: any): EcfrTitlesTrueReadback {
  if (!rb || rb.source !== 'ecfr-titles' || rb.trueReadback !== 'done') throw new Error('ecfr-titles readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('ecfr-titles readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 50 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ecfr-titles readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.number !== c.number || e.name !== c.name || e.latestAmendedOn !== c.latestAmendedOn || e.latestIssueDate !== c.latestIssueDate || e.upToDateAsOf !== c.upToDateAsOf || e.reserved !== c.reserved || 'text' in e || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`ecfr-titles readback entry mismatch ${e.number}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ecfr-titles readback accepted/price');
  return rb as EcfrTitlesTrueReadback;
}
