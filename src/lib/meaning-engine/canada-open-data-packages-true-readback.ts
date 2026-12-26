// Canada Open Government 数据集真读回读校验（CMD254·liudi-real-s1f4-1225）
// 清单复抓 33347B sha 与目录卡全等、totalResults=2912 未漂移
// （result.count、q=climate 查询口径，样本第一页三条非全部
// 加拿大开放数据集明细）；逐 id 官方 package_show 真抓 3/3
// HTTP200，id/title/metadataModified/licenseId/organizationName
// 与目录卡 match 3/3；样本不收 author_email/maintainer/
// resources/notes。
import type { CanadaOpenDataPackagesCatalogCard } from './canada-open-data-packages-catalog-card';
export interface CanadaOpenDataPackagesReadbackEntry { id: string; title: string; metadataModified: string; licenseId: string; organizationName: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CanadaOpenDataPackagesTrueReadback { source: 'canada-open-data-packages'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CanadaOpenDataPackagesReadbackEntry[]; accepted: false; price: null; }
export function validateCanadaOpenDataPackagesTrueReadback(card: CanadaOpenDataPackagesCatalogCard, rb: any): CanadaOpenDataPackagesTrueReadback {
  if (!rb || rb.source !== 'canada-open-data-packages' || rb.trueReadback !== 'done') throw new Error('canada-open-data-packages readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('canada-open-data-packages readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 2912 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('canada-open-data-packages readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.metadataModified !== c.metadataModified || e.licenseId !== c.licenseId || e.organizationName !== c.organizationName || 'author_email' in e || 'maintainer' in e || 'resources' in e || 'notes' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`canada-open-data-packages readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('canada-open-data-packages readback accepted/price');
  return rb as CanadaOpenDataPackagesTrueReadback;
}
