// NSF 科研资助目录真读回读校验（CMD254·liudi-real-s6k27-1225）
// 复抓官方 Awards API keyword=quantum rpp=3，HTTP200 14167B，
// sha 与目录卡全等无漂移；身份 id/title/awardeeName/
// fundsObligatedAmt match 3/3。totalResults=10000 为
// keyword=quantum 查询口径（疑似封顶）、非 NSF 全集，
// 样本前三条非全部明细，不收 abstractText/piEmail/电话/地址。
import type { NsfAwardsCatalogCard } from './nsf-awards-catalog-card';
export interface NsfAwardsReadbackEntry { id: string; title: string; awardeeName: string; fundsObligatedAmt: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NsfAwardsTrueReadback { source: 'nsf-awards'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NsfAwardsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateNsfAwardsTrueReadback(card: NsfAwardsCatalogCard, rb: any): NsfAwardsTrueReadback {
  if (!rb || rb.source !== 'nsf-awards' || rb.trueReadback !== 'done') throw new Error('nsf-awards readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nsf-awards readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 10000 || rb.refetchBytes !== 14167 || rb.refetchSha256 !== '0a06a8f0b349368257bc135f28f09da30dec7c8d92c6302b95e553fdde58214f' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nsf-awards readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.awardeeName !== c.awardeeName || e.fundsObligatedAmt !== c.fundsObligatedAmt || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nsf-awards readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=10000') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not NSF whole catalogue')) throw new Error('nsf-awards readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('nsf-awards readback accepted/price');
  return rb as NsfAwardsTrueReadback;
}
