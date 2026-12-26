// Packagist 包搜索真读回读校验（CMD254·liudi-real-s6e1-1225）
// 清单复抓 1015B sha 与目录卡全等、totalResults=42 未漂移
// （q=climate 查询口径，样本第一页三条非全部包明细）；
// 逐 name 官方 packages/{name}.json 真抓 3/3 HTTP200，name/favers
// 与目录卡 match 3/3，downloads 活数漂移如实记 downloadsDrift
// （搜索索引滞后于包统计）；样本不收 description/repository/url。
import type { PackagistSearchCatalogCard } from './packagist-search-catalog-card';
export interface PackagistSearchReadbackEntry { name: string; downloads: number; refetchDownloads: number; downloadsDrift: number; favers: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PackagistSearchTrueReadback { source: 'packagist-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: PackagistSearchReadbackEntry[]; accepted: false; price: null; }
export function validatePackagistSearchTrueReadback(card: PackagistSearchCatalogCard, rb: any): PackagistSearchTrueReadback {
  if (!rb || rb.source !== 'packagist-search' || rb.trueReadback !== 'done') throw new Error('packagist-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('packagist-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 42 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('packagist-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.downloads !== c.downloads || e.favers !== c.favers || 'description' in e || 'repository' in e || 'url' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`packagist-search readback entry mismatch ${e.name}`);
    if (!Number.isInteger(e.refetchDownloads) || e.downloadsDrift !== e.refetchDownloads - c.downloads) throw new Error(`packagist-search readback downloads drift mismatch ${e.name}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('packagist-search readback accepted/price');
  return rb as PackagistSearchTrueReadback;
}
