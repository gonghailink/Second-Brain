// DBpedia 城市实体 SPARQL 真读回读校验（CMD254·liudi-real-s2m18-1225）
// 复抓官方 SPARQL City 英文 label LIMIT 3，HTTP200 628B，
// sha256 与目录卡全等无漂移；身份 uri/label match 3/3。
// 接口未给总数 totalResults=null 不垫数（样本口径，非 DBpedia
// 全集），样本前三条非全部城市明细，不收 abstract/坐标/人口。
import type { DbpediaCatalogCard } from './dbpedia-cities-catalog-card';
export interface DbpediaReadbackEntry { uri: string; label: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DbpediaTrueReadback { source: 'dbpedia-cities'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DbpediaReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDbpediaTrueReadback(card: DbpediaCatalogCard, rb: any): DbpediaTrueReadback {
  if (!rb || rb.source !== 'dbpedia-cities' || rb.trueReadback !== 'done') throw new Error('dbpedia readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('dbpedia readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 628 || rb.refetchSha256 !== '2cfb7e34cf8c66171ae10a05021bd7c091e4edaee1cfe3ae6614e97221ea9336' || rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('dbpedia readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.uri !== c.uri || e.label !== c.label || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`dbpedia readback entry mismatch ${e.uri}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('identical') || !String(rb.note).includes('match 3/3')) throw new Error('dbpedia readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('dbpedia readback accepted/price');
  return rb as DbpediaTrueReadback;
}
