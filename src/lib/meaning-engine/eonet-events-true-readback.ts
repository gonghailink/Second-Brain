// NASA EONET 自然事件真读回读校验（CMD254·liudi-real-s6k23-1225）
// 复抓官方 API v3 events limit=3 status=open，HTTP200 3936B，
// sha 与目录卡全等无漂移；身份 id/title/categoryId/
// categoryTitle/sourceId match 3/3。接口未给开放事件总数，
// totalResults=null 不垫数，样本前三条非全部明细；
// 不收 geometry/坐标/量级/描述/来源网址。
import type { EonetCatalogCard } from './eonet-events-catalog-card';
export interface EonetReadbackEntry { id: string; title: string; categoryId: string; categoryTitle: string; sourceId: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EonetTrueReadback { source: 'eonet-events'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EonetReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEonetTrueReadback(card: EonetCatalogCard, rb: any): EonetTrueReadback {
  if (!rb || rb.source !== 'eonet-events' || rb.trueReadback !== 'done') throw new Error('eonet readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('eonet readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 3936 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('eonet readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.categoryId !== c.categoryId || e.categoryTitle !== c.categoryTitle || e.sourceId !== c.sourceId || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`eonet readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('sha identical') || !String(rb.note).includes('match 3/3')) throw new Error('eonet readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('eonet readback accepted/price');
  return rb as EonetTrueReadback;
}
