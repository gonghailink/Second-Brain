// EmojiHub 表情目录 真读回读校验（CMD254·liudi-real-s1m63-1225）
// 复抓官方 emojihub.yurace.pro/api/all，HTTP200
// 255159B，sha 与目录卡全等无漂移，name/unicode
// match 3/3，实查 1791 条样本前三；裸数组接口未给
// 总数字段 refetchTotalResults=null 不垫数，
// /api/all 口径、非 EmojiHub 全集，不收
// category/group/htmlCode 明细。
import type { EmojihubCatalogCard } from './emojihub-catalog-card';
export interface EmojihubReadbackEntry { name: string; unicode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EmojihubTrueReadback { source: 'emojihub'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EmojihubReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEmojihubTrueReadback(card: EmojihubCatalogCard, rb: any): EmojihubTrueReadback {
  if (!rb || rb.source !== 'emojihub' || rb.trueReadback !== 'done') throw new Error('emojihub readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('emojihub readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 255159 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('emojihub readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.unicode !== c.unicode || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`emojihub readback entry mismatch ${e.unicode}`);
  });
  if (!String(rb.note).includes('/api/all query scope') || !String(rb.note).includes('not whole EmojiHub') || !String(rb.note).includes('name/unicode only')) throw new Error('emojihub readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('emojihub readback accepted/price');
  return rb as EmojihubTrueReadback;
}
