// WoRMS 真读回读校验（CMD254·liudi-real-s3d4-1225）
// 清单复抓 HTTP200 46414B、sha 与目录卡全等，响应数组
// 50 条分页上限未给总数，refetchTotalResults=null 不垫数
// （name=Gadus like=true marine_only=true 查询口径，样本
// 第一页三条非全部名录明细）；逐 AphiaID 官方
// AphiaRecordByAphiaID 真抓 3/3 HTTP200（中途 503/超时
// 如实重试后成功，未绕），aphiaId/scientificName/
// authority/status/rank/family 与目录卡 match 3/3；
// 样本不收 url/citation。
import type { WormsAphiaRecordsCatalogCard } from './worms-aphia-records-catalog-card';
export interface WormsAphiaRecordsReadbackEntry { aphiaId: number; scientificName: string; authority: string; status: string; rank: string; family: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface WormsAphiaRecordsTrueReadback { source: 'worms-aphia-records'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: WormsAphiaRecordsReadbackEntry[]; accepted: false; price: null; }
export function validateWormsAphiaRecordsTrueReadback(card: WormsAphiaRecordsCatalogCard, rb: any): WormsAphiaRecordsTrueReadback {
  if (!rb || rb.source !== 'worms-aphia-records' || rb.trueReadback !== 'done') throw new Error('worms-aphia-records readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('worms-aphia-records readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 46414 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('worms-aphia-records readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.aphiaId !== c.aphiaId || e.scientificName !== c.scientificName || e.authority !== c.authority || e.status !== c.status || e.rank !== c.rank || e.family !== c.family || 'url' in e || 'citation' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`worms-aphia-records readback entry mismatch ${e.aphiaId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('worms-aphia-records readback accepted/price');
  return rb as WormsAphiaRecordsTrueReadback;
}
