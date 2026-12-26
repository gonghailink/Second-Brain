// Lorem Picsum 照片目录 真读回读校验（CMD254·liudi-real-s1m71-1225）
// 复抓 picsum.photos/v2/list?page=1&limit=3
// HTTP200 515B，sha256 与目录卡全等无漂移，
// id/author/width/height match 3/3。
// limit=3 是查询量非全集总数，
// refetchTotalResults=null 不垫数，/v2/list 口径、
// 非 Picsum 全集，不收 url/download_url 明细。
import type { PicsumCatalogCard } from './picsum-catalog-card';
export interface PicsumReadbackEntry { id: string; author: string; width: number; height: number; httpStatus: number; match: boolean; }
export interface PicsumTrueReadback { source: 'picsum'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: PicsumReadbackEntry[]; note: string; accepted: false; price: null; }
export function validatePicsumTrueReadback(card: PicsumCatalogCard, rb: any): PicsumTrueReadback {
  if (!rb || rb.source !== 'picsum' || rb.trueReadback !== 'done') throw new Error('picsum readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('picsum readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 515 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('picsum readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.author !== c.author || e.width !== c.width || e.height !== c.height || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200) throw new Error(`picsum readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('/v2/list query scope') || !String(rb.note).includes('not whole Picsum') || !String(rb.note).includes('id/author/width/height only') || !String(rb.note).includes('identical to catalog')) throw new Error('picsum readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('picsum readback accepted/price');
  return rb as PicsumTrueReadback;
}
