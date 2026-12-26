// ITIS 俗名检索真读回读校验（CMD254·liudi-real-s6k46-1225）
// 复抓官方 searchByCommonName?srchKey=trout，HTTP200
// 10,964B，sha 与目录卡全等无漂移，commonName/tsn
// match 3/3，实查 commonNames 85 条；接口未给总数字段
// refetchTotalResults=null 不垫数，srchKey=trout 检索
// 口径、非 ITIS 全集，样本前三非全部明细，只收
// commonName/language/tsn，不收 class 明细。
import type { ItisCommonNameSearchCatalogCard } from './itis-common-name-search-catalog-card';
export interface ItisCommonNameSearchReadbackEntry { commonName: string; tsn: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ItisCommonNameSearchTrueReadback { source: 'itis-common-name-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchObservedCommonNames: 85; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ItisCommonNameSearchReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateItisCommonNameSearchTrueReadback(card: ItisCommonNameSearchCatalogCard, rb: any): ItisCommonNameSearchTrueReadback {
  if (!rb || rb.source !== 'itis-common-name-search' || rb.trueReadback !== 'done') throw new Error('itis-common-name-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('itis-common-name-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchObservedCommonNames !== 85 || rb.refetchBytes !== 10964 || rb.refetchSha256 !== 'e6635597621af23f7441c134755de77592b3f03e1dc5c0019629acad1dcfff47' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('itis-common-name-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.commonName !== c.commonName || e.tsn !== c.tsn || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`itis-common-name-search readback entry mismatch ${e.commonName}`);
  });
  if (!String(rb.note).includes('srchKey=trout') || !String(rb.note).includes('not whole ITIS') || !String(rb.note).includes('commonName/language/tsn only')) throw new Error('itis-common-name-search readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('itis-common-name-search readback accepted/price');
  return rb as ItisCommonNameSearchTrueReadback;
}
