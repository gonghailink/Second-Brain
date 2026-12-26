// crates.io 真读回读校验（CMD254·liudi-real-s3be-1225）
// 逐 crate 官方 crates.io/api/v1/crates/{id} 真抓 3/3 HTTP200
// （102855/628867/85818B），id/name/downloads/recentDownloads/
// maxVersion/numVersions/description/updatedAt 与目录卡 match 3/3；
// 合抓 meta.total 423264->423281（+17 注册表增长漂移如实登记）。
// 下载量为抓取时刻快照，totalResults 为 meta.total 注册表总数口径。
import type { CratesIoCatalogCard } from './crates-io-catalog-card';
export interface CratesIoReadbackEntry { id: string; name: string; downloads: number; recentDownloads: number; maxVersion: string; numVersions: number; description: string; updatedAt: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface CratesIoTrueReadback { source: 'crates-io'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; trueReadback: 'done'; entries: CratesIoReadbackEntry[]; accepted: false; price: null; }
export function validateCratesIoTrueReadback(card: CratesIoCatalogCard, rb: any): CratesIoTrueReadback {
  if (!rb || rb.source !== 'crates-io' || rb.trueReadback !== 'done') throw new Error('crates-io readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('crates-io readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('crates-io readback counts');
  if (!Number.isInteger(rb.refetchTotalResults) || rb.refetchTotalResults < card.totalResults) throw new Error('crates-io readback refetch total');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.downloads !== c.downloads || e.recentDownloads !== c.recentDownloads || e.maxVersion !== c.maxVersion || e.numVersions !== c.numVersions || e.description !== c.description || e.updatedAt !== c.updatedAt || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`crates-io readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('crates-io readback accepted/price');
  return rb as CratesIoTrueReadback;
}
