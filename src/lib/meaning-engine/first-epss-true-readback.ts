// FIRST EPSS 真读回读校验（CMD254·liudi-real-s1m79-1225）
// 复抓 api.first.org data/v1/epss?limit=3
// HTTP200 392B，sha256 与目录卡全等无漂移，
// cve match 3/3。接口 total=434025 为 EPSS 评分
// 记录总数口径，limit=3 是查询量；不收
// epss/percentile 评分明细。
import type { FirstEpssCatalogCard } from './first-epss-catalog-card';
export interface FirstEpssReadbackEntry { cve: string; httpStatus: number; match: boolean; }
export interface FirstEpssTrueReadback { source: 'first-epss'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: FirstEpssReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateFirstEpssTrueReadback(card: FirstEpssCatalogCard, rb: any): FirstEpssTrueReadback {
  if (!rb || rb.source !== 'first-epss' || rb.trueReadback !== 'done') throw new Error('first-epss readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('first-epss readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 434025 || rb.refetchBytes !== 392 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('first-epss readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.cve !== c.cve || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`first-epss readback entry mismatch ${e.cve}`);
  });
  if (!String(rb.note).includes('epss query scope') || !String(rb.note).includes('not whole FIRST') || !String(rb.note).includes('cve only') || !String(rb.note).includes('identical to catalog')) throw new Error('first-epss readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('first-epss readback accepted/price');
  return rb as FirstEpssTrueReadback;
}
