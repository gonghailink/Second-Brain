// AdviceSlip 真读回读校验（CMD254·liudi-real-s6h6-1225）
// 清单复抓 1213B sha 与目录卡全等、totalResults=11 未漂移
// （total_results、query=life 查询口径，样本返回清单前三条
// 非全部建议明细）；逐 id 官方 /advice/{id} 真抓 3/3 HTTP200
// （该端点只回 id/advice，date 以清单复抓为准），
// id/advice/date 与目录卡 match 3/3；样本只收 id/advice/date。
import type { AdviceSlipSearchCatalogCard } from './adviceslip-search-catalog-card';
export interface AdviceSlipSearchReadbackEntry { id: number; advice: string; date: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface AdviceSlipSearchTrueReadback { source: 'adviceslip-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: AdviceSlipSearchReadbackEntry[]; accepted: false; price: null; }
export function validateAdviceSlipSearchTrueReadback(card: AdviceSlipSearchCatalogCard, rb: any): AdviceSlipSearchTrueReadback {
  if (!rb || rb.source !== 'adviceslip-search' || rb.trueReadback !== 'done') throw new Error('adviceslip-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('adviceslip-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 11 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('adviceslip-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.advice !== c.advice || e.date !== c.date || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`adviceslip-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('adviceslip-search readback accepted/price');
  return rb as AdviceSlipSearchTrueReadback;
}
