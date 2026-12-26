// UN SDG 真读回读校验（CMD254·liudi-real-s6bx-1225）
// 官方 Goal/List includechildren=false 复抓 HTTP200 7910B，
// sha256 与目录卡全等，code/title/uri match 3/3，
// totalResults=17 数组长度清单口径，样本前三条非全部目标明细；
// 逐 goal /v1/sdg/Goal/{code} 探针 HTTP404 如实登记不绕；
// 样本不收 description 长文。
import type { UnSdgGoalsCatalogCard } from './un-sdg-goals-catalog-card';
export interface UnSdgReadbackEntry { code: string; title: string; uri: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface UnSdgTrueReadback { source: 'un-sdg-goals'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; trueReadback: 'done'; entries: UnSdgReadbackEntry[]; accepted: false; price: null; }
export function validateUnSdgTrueReadback(card: UnSdgGoalsCatalogCard, rb: any): UnSdgTrueReadback {
  if (!rb || rb.source !== 'un-sdg-goals' || rb.trueReadback !== 'done') throw new Error('un-sdg readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('un-sdg readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 17 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('un-sdg readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.title !== c.title || e.uri !== c.uri || 'description' in e || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`un-sdg readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('un-sdg readback accepted/price');
  return rb as UnSdgTrueReadback;
}
