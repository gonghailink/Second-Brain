// CERN Open Data 记录目录真读回读校验（CMD254·liudi-real-s2c4-1225）
// records 清单复抓 26417B sha 与目录卡全等、totalResults=82446
// 未漂移（hits.total records 目录口径，样本第一页三条非全部
// 记录明细）；逐 recid 官方 /api/records/{id} 真抓 3/3 HTTP200，
// recid/title/typePrimary/experiment/datePublished 与目录卡
// match 3/3；样本只收上述五字段，不收 abstract/files。
import type { CernOpendataCatalogCard } from './cern-opendata-records-catalog-card';
export interface CernOpendataReadbackEntry { recid: string; title: string; typePrimary: string; experiment: string; datePublished: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CernOpendataTrueReadback { source: 'cern-opendata-records'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CernOpendataReadbackEntry[]; accepted: false; price: null; }
export function validateCernOpendataTrueReadback(card: CernOpendataCatalogCard, rb: any): CernOpendataTrueReadback {
  if (!rb || rb.source !== 'cern-opendata-records' || rb.trueReadback !== 'done') throw new Error('cern-opendata readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('cern-opendata readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 82446 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cern-opendata readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.recid !== c.recid || e.title !== c.title || e.typePrimary !== c.typePrimary || e.experiment !== c.experiment || e.datePublished !== c.datePublished || 'abstract' in e || 'files' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`cern-opendata readback entry mismatch ${e.recid}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cern-opendata readback accepted/price');
  return rb as CernOpendataTrueReadback;
}
