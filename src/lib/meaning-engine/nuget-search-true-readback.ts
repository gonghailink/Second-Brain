// NuGet 真读回读校验（CMD254·liudi-real-s2f1-1225）
// 清单复抓 7445B sha 与目录卡全等、totalResults=28 未漂移
// （totalHits q=climate 查询口径，样本第一页三条非全部包
// 明细）；逐 id 官方 search packageid: 真抓 3/3 HTTP200，
// id/version/totalDownloads/verified 与目录卡 match 3/3，
// 下载数无漂移；样本不收 description/authors/owners/
// projectUrl/licenseUrl/versions。
import type { NugetSearchCatalogCard } from './nuget-search-catalog-card';
export interface NugetSearchReadbackEntry { id: string; version: string; totalDownloads: number; verified: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NugetSearchTrueReadback { source: 'nuget-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: NugetSearchReadbackEntry[]; accepted: false; price: null; }
export function validateNugetSearchTrueReadback(card: NugetSearchCatalogCard, rb: any): NugetSearchTrueReadback {
  if (!rb || rb.source !== 'nuget-search' || rb.trueReadback !== 'done') throw new Error('nuget-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('nuget-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 28 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nuget-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.version !== c.version || e.totalDownloads !== c.totalDownloads || e.verified !== c.verified || 'description' in e || 'authors' in e || 'owners' in e || 'projectUrl' in e || 'licenseUrl' in e || 'versions' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`nuget-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nuget-search readback accepted/price');
  return rb as NugetSearchTrueReadback;
}
