// data.gov.uk 真读回读校验（CMD254·liudi-real-s3bu-1225）
// 逐 id 官方 package_show 复抓 3/3 HTTP200，身份字段 match 3/3；
// 清单复抓 sha 与目录卡全等、count=5819 未漂移（q=climate 查询口径，
// 样本第一页三条非全部明细）。两条 metadataModified 复抓漂移如实登记
// （目录卡 2026-09-25 → 复抓 2026-12-18），不藏；不收 creator/notes。
import type { DatagovukCatalogCard } from './datagovuk-packages-catalog-card';
export interface DatagovukReadbackEntry { id: string; name: string; title: string; organizationTitle: string; numResources: number; metadataModified: string; refetchMetadataModified: string; metadataDrift: boolean; licenseId: string | null; httpStatus: number; bytes: number; match: boolean; }
export interface DatagovukTrueReadback { source: 'datagovuk-packages'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DatagovukReadbackEntry[]; accepted: false; price: null; }
export function validateDatagovukTrueReadback(card: DatagovukCatalogCard, rb: any): DatagovukTrueReadback {
  if (!rb || rb.source !== 'datagovuk-packages' || rb.trueReadback !== 'done') throw new Error('datagovuk readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('datagovuk readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 5819 || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('datagovuk readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.title !== c.title || e.organizationTitle !== c.organizationTitle || e.numResources !== c.numResources || e.metadataModified !== c.metadataModified || e.licenseId !== c.licenseId || typeof e.refetchMetadataModified !== 'string' || e.metadataDrift !== (e.refetchMetadataModified !== c.metadataModified) || 'creator_user_id' in e || 'notes' in e || e.match !== true || e.httpStatus !== 200 || !(e.bytes > 0)) throw new Error(`datagovuk readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('datagovuk readback accepted/price');
  return rb as DatagovukTrueReadback;
}
