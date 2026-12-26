// Datamuse 真读回读校验（CMD254·liudi-real-s2h4-1225）
// 清单复抓 176B sha 与目录卡全等、totalResults=null 未漂移
// （接口未给总数诚实不垫数，ml=climate&max=3 查询口径，
// 样本为返回三条非全部关联词明细）；逐词官方
// /words?sp={word}&max=1 真抓 3/3 HTTP200，返回 word 与
// 目录卡 match 3/3（sp 口径 score 与 ml 口径不同，不冒充
// 同分，score 只钉目录卡 ml 值）；样本不收 tags。
import type { DatamuseWordsCatalogCard } from './datamuse-words-catalog-card';
export interface DatamuseWordsReadbackEntry { word: string; score: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DatamuseWordsTrueReadback { source: 'datamuse-words'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchSha256: string; trueReadback: 'done'; entries: DatamuseWordsReadbackEntry[]; accepted: false; price: null; }
export function validateDatamuseWordsTrueReadback(card: DatamuseWordsCatalogCard, rb: any): DatamuseWordsTrueReadback {
  if (!rb || rb.source !== 'datamuse-words' || rb.trueReadback !== 'done') throw new Error('datamuse-words readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('datamuse-words readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('datamuse-words readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.word !== c.word || e.score !== c.score || 'tags' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`datamuse-words readback entry mismatch ${e.word}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('datamuse-words readback accepted/price');
  return rb as DatamuseWordsTrueReadback;
}
