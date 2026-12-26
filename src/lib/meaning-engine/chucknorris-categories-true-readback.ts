// Chuck Norris 笑话分类 真读回读校验（CMD254·liudi-real-s2m65-1225）
// 复抓官方 api.chucknorris.io/jokes/categories，HTTP200
// 149B，sha 与目录卡全等无漂移，category match
// 3/3，实查 16 个分类样本前三；裸数组接口未给总数字段
// refetchTotalResults=null 不垫数，/jokes/categories
// 口径、非笑话全集，不收笑话正文/icon_url/url 明细。
import type { ChucknorrisCategoriesCatalogCard } from './chucknorris-categories-catalog-card';
export interface ChucknorrisCategoriesReadbackEntry { category: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ChucknorrisCategoriesTrueReadback { source: 'chucknorris-categories'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ChucknorrisCategoriesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateChucknorrisCategoriesTrueReadback(card: ChucknorrisCategoriesCatalogCard, rb: any): ChucknorrisCategoriesTrueReadback {
  if (!rb || rb.source !== 'chucknorris-categories' || rb.trueReadback !== 'done') throw new Error('chucknorris-categories readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('chucknorris-categories readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 149 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('chucknorris-categories readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.category !== c.category || Object.keys(e).length !== 5 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`chucknorris-categories readback entry mismatch ${e.category}`);
  });
  if (!String(rb.note).includes('/jokes/categories query scope') || !String(rb.note).includes('not whole joke corpus') || !String(rb.note).includes('category only')) throw new Error('chucknorris-categories readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('chucknorris-categories readback accepted/price');
  return rb as ChucknorrisCategoriesTrueReadback;
}
