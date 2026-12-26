// UNHCR 难民人口真读回读校验（CMD254·liudi-real-s1m2-1225）
// 复抓官方端点 year=2023&coo_all=true&limit=3 HTTP200 885B，
// sha 与目录卡全等无漂移，身份 match 3/3；接口 total=[] 未给
// 总数 totalResults=null 不垫数；样本只收
// coo/cooName/refugees，不收 coa/stateless/ooc/oip/hst 明细。
import type { UnhcrPopulationCatalogCard } from './unhcr-population-catalog-card';
export interface UnhcrReadbackEntry { coo: string; cooName: string; refugees: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface UnhcrTrueReadback { source: 'unhcr-population'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: UnhcrReadbackEntry[]; accepted: false; price: null; }
export function validateUnhcrTrueReadback(card: UnhcrPopulationCatalogCard, rb: any): UnhcrTrueReadback {
  if (!rb || rb.source !== 'unhcr-population' || rb.trueReadback !== 'done') throw new Error('unhcr readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('unhcr readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 885 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('unhcr readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.coo !== c.coo || e.cooName !== c.cooName || e.refugees !== c.refugees || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`unhcr readback entry mismatch ${e.coo}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('unhcr readback accepted/price');
  return rb as UnhcrTrueReadback;
}
