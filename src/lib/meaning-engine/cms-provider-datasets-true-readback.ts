// CMS Provider Data 数据集目录真读回读校验（CMD254·liudi-real-s1d7-1225）
// metastore 清单复抓 561009B sha 与目录卡全等、totalResults=239
// 未漂移（provider-data 目录口径，样本前三条非全部数据集明细）；
// 逐 identifier 官方 metastore item 真抓 3/3 HTTP200，
// identifier/title/modified/accessLevel 与目录卡 match 3/3；
// 样本只收 identifier/title/modified/accessLevel，不收
// contactPoint 与 keyword 明细。注：自定义 UA 探针 HTTP403 如实
// 记录未绕，curl 默认 UA 官方无钥匙端点复抓 HTTP200。
import type { CmsProviderDatasetsCatalogCard } from './cms-provider-datasets-catalog-card';
export interface CmsProviderDatasetsReadbackEntry { identifier: string; title: string; modified: string; accessLevel: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CmsProviderDatasetsTrueReadback { source: 'cms-provider-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CmsProviderDatasetsReadbackEntry[]; accepted: false; price: null; }
export function validateCmsProviderDatasetsTrueReadback(card: CmsProviderDatasetsCatalogCard, rb: any): CmsProviderDatasetsTrueReadback {
  if (!rb || rb.source !== 'cms-provider-datasets' || rb.trueReadback !== 'done') throw new Error('cms-provider-datasets readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('cms-provider-datasets readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 239 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cms-provider-datasets readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.identifier !== c.identifier || e.title !== c.title || e.modified !== c.modified || e.accessLevel !== c.accessLevel || 'contactPoint' in e || 'keyword' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`cms-provider-datasets readback entry mismatch ${e.identifier}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cms-provider-datasets readback accepted/price');
  return rb as CmsProviderDatasetsTrueReadback;
}
