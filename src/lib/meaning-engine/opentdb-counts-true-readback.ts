// Open Trivia DB 全局计数真读回读校验（CMD254·liudi-real-s6j8-1225）
// 官方端点 api_count_global.php 复抓 HTTP200 3734B sha 与目录卡
// 全等、overall.total_num_of_questions=21783 全局计数口径未漂移；
// 前三类 categoryId 9/10/11 total/pending/verified/rejected
// 与目录卡 match 3/3；overall 分项和与总数差 17 如实留痕；
// 样本只收类目计数，不收题目/答案内容。
import type { OpenTdbCountsCatalogCard } from './opentdb-counts-catalog-card';
export interface OpenTdbCountsReadbackEntry { categoryId: number; totalQuestions: number; pendingQuestions: number; verifiedQuestions: number; rejectedQuestions: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpenTdbCountsTrueReadback { source: 'opentdb-counts'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: OpenTdbCountsReadbackEntry[]; accepted: false; price: null; }
export function validateOpenTdbCountsTrueReadback(card: OpenTdbCountsCatalogCard, rb: any): OpenTdbCountsTrueReadback {
  if (!rb || rb.source !== 'opentdb-counts' || rb.trueReadback !== 'done') throw new Error('opentdb-counts readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('opentdb-counts readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 21783 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('opentdb-counts readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.categoryId !== c.categoryId || e.totalQuestions !== c.totalQuestions || e.pendingQuestions !== c.pendingQuestions || e.verifiedQuestions !== c.verifiedQuestions || e.rejectedQuestions !== c.rejectedQuestions || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`opentdb-counts readback entry mismatch ${e.categoryId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('opentdb-counts readback accepted/price');
  return rb as OpenTdbCountsTrueReadback;
}
