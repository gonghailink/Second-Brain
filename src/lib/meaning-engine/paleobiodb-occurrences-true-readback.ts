// PaleobiologyDB 真读回读校验（CMD254·liudi-real-s6bt-1225）
// 逐 id 官方 paleobiodb.org/data1.2/occs/single.json 复抓 3/3 HTTP200
// （337/390/411B），id/taxonName/identifiedName/rank/earlyInterval/
// earlyAgeMa/lateAgeMa 与目录卡全字段 match 3/3；totalResults=710
// 仍为 records_found、base_name=Canis 查询口径，样本为第一页三条，
// 非全部化石产出明细；样本不收采集者与文献个人字段。
import type { PaleobiodbOccurrencesCatalogCard } from './paleobiodb-occurrences-catalog-card';
export interface PaleobiodbReadbackEntry { id: string; taxonName: string; identifiedName: string; rank: number; earlyInterval: string; earlyAgeMa: number; lateAgeMa: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PaleobiodbTrueReadback { source: 'paleobiodb-occurrences'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: PaleobiodbReadbackEntry[]; accepted: false; price: null; }
export function validatePaleobiodbTrueReadback(card: PaleobiodbOccurrencesCatalogCard, rb: any): PaleobiodbTrueReadback {
  if (!rb || rb.source !== 'paleobiodb-occurrences' || rb.trueReadback !== 'done') throw new Error('paleobiodb readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('paleobiodb readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('paleobiodb readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.taxonName !== c.taxonName || e.identifiedName !== c.identifiedName || e.rank !== c.rank || e.earlyInterval !== c.earlyInterval || e.earlyAgeMa !== c.earlyAgeMa || e.lateAgeMa !== c.lateAgeMa || 'collector' in e || 'reference' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`paleobiodb readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('paleobiodb readback accepted/price');
  return rb as PaleobiodbTrueReadback;
}
