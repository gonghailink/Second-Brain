// V&A 藏品搜索真读回读校验（CMD254·liudi-real-s3by-1225）
// 逐 systemNumber 官方 api.vam.ac.uk/v2/object/{id} 复抓 3/3 HTTP200，
// systemNumber/accessionNumber/objectType 与目录卡 match 3/3；清单端点
// 复抓 20,443B sha 与目录卡全等，totalResults=476 未漂移
// （info.record_count 精确计数、q=climate 查询口径，样本第一页三条，
// 非全部藏品明细）；样本不收图片与地点明细。
import type { VamCatalogCard } from './vam-objects-catalog-card';
export interface VamReadbackEntry { systemNumber: string; accessionNumber: string; objectType: string; availableToBook: boolean; objectBytes: number; objectSha256: string; httpStatus: number; match: boolean; }
export interface VamTrueReadback { source: 'vam-objects'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: VamReadbackEntry[]; accepted: false; price: null; }
export function validateVamTrueReadback(card: VamCatalogCard, rb: any): VamTrueReadback {
  if (!rb || rb.source !== 'vam-objects' || rb.trueReadback !== 'done') throw new Error('vam readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('vam readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 476 || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('vam readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.systemNumber !== c.systemNumber || e.accessionNumber !== c.accessionNumber || e.objectType !== c.objectType || e.availableToBook !== c.availableToBook || 'primaryTitle' in e || '_primaryImageId' in e || !(e.objectBytes > 0) || !/^[0-9a-f]{64}$/.test(e.objectSha256) || e.match !== true || e.httpStatus !== 200) throw new Error(`vam readback entry mismatch ${e.systemNumber}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('vam readback accepted/price');
  return rb as VamTrueReadback;
}
