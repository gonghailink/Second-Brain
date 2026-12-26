// SSB 挪威统计局主题目录真读回读校验（CMD254·liudi-real-s1m10-1225）
// 复抓官方端点 /api/v0/en/table HTTP200 1314B，sha 与目录卡全等无漂移，
// 身份 id/type/text match 3/3，返回 23 行主题清单；接口未给总数
// totalResults=null 不垫数，样本只收 id/type/text。
import type { SsbCatalogCard } from './ssb-subjects-catalog-card';
export interface SsbReadbackEntry { id: string; type: string; text: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SsbTrueReadback { source: 'ssb-subjects'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: SsbReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateSsbTrueReadback(card: SsbCatalogCard, rb: any): SsbTrueReadback {
  if (!rb || rb.source !== 'ssb-subjects' || rb.trueReadback !== 'done') throw new Error('ssb readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ssb readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 1314 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== '78a27b67dea3cfcd2f3dd523d4fe57ac8b597eb67dbb5576ec741f70af857232' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ssb readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.type !== c.type || e.text !== c.text || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`ssb readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null')) throw new Error('ssb readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('ssb readback accepted/price');
  return rb as SsbTrueReadback;
}
