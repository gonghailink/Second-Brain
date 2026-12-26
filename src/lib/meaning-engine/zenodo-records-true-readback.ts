// Zenodo 真读回读校验（CMD254·liudi-real-s1c1-1225）
// 逐记录官方 /api/records/{id} 真抓 3/3 HTTP200，全字段与目录卡
// match 3/3；清单复抓 total 126095→126096 (+1 漂移登记、顺序已变)，
// 样本第一页三条非全部记录明细；样本不收 creators/description/files。
import type { ZenodoRecordsCatalogCard } from './zenodo-records-catalog-card';
export interface ZenodoReadbackEntry { id: number; doi: string; title: string; publicationDate: string; resourceType: string; accessRight: string; licenseId: string | null; fileCount: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ZenodoTrueReadback { source: 'zenodo-records'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: ZenodoReadbackEntry[]; accepted: false; price: null; }
export function validateZenodoTrueReadback(card: ZenodoRecordsCatalogCard, rb: any): ZenodoTrueReadback {
  if (!rb || rb.source !== 'zenodo-records' || rb.trueReadback !== 'done') throw new Error('zenodo readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 === card.sha256) throw new Error('zenodo readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 126096 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('zenodo readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.doi !== c.doi || e.title !== c.title || e.publicationDate !== c.publicationDate || e.resourceType !== c.resourceType || e.accessRight !== c.accessRight || e.licenseId !== c.licenseId || e.fileCount !== c.fileCount || 'creators' in e || 'description' in e || 'files' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`zenodo readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('zenodo readback accepted/price');
  return rb as ZenodoTrueReadback;
}
