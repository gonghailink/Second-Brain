// OBIS 海洋生物多样性出现记录真读回读校验（CMD254·liudi-real-s3c6-1225）
// 清单复抓 6704B sha 与目录卡全等、totalResults=3234173 未漂移
// （scientificname=Gadus morhua 查询口径，样本第一页三条非全部明细）；
// 逐 id 官方 /v3/occurrence/{id} 真抓 3/3 HTTP200，
// id/scientificName/datasetID/dateYear/basisOfRecord 与目录卡
// match 3/3；样本不收精确坐标与 occurrenceID。
import type { ObisCatalogCard } from './obis-occurrence-catalog-card';
export interface ObisReadbackEntry { id: string; scientificName: string; datasetID: string; dateYear: number; basisOfRecord: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ObisTrueReadback { source: 'obis-occurrence'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: ObisReadbackEntry[]; accepted: false; price: null; }
export function validateObisTrueReadback(card: ObisCatalogCard, rb: any): ObisTrueReadback {
  if (!rb || rb.source !== 'obis-occurrence' || rb.trueReadback !== 'done') throw new Error('obis-occurrence readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('obis-occurrence readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 3234173 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('obis-occurrence readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.scientificName !== c.scientificName || e.datasetID !== c.datasetID || e.dateYear !== c.dateYear || e.basisOfRecord !== c.basisOfRecord || 'decimalLatitude' in e || 'decimalLongitude' in e || 'occurrenceID' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`obis-occurrence readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('obis-occurrence readback accepted/price');
  return rb as ObisTrueReadback;
}
