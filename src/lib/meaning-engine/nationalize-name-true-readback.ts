// Nationalize 姓名国籍预测 真读回读校验（CMD254·liudi-real-s1m51-1225）
// 复抓官方 api.nationalize.io?name=michael，HTTP200
// 261B，sha 与目录卡全等无漂移，countryId/
// probability match 3/3，实查 5 条国家预测；
// 接口 count=2540137 为姓名样本量口径
// refetchTotalResults=null 不垫数，?name=michael
// 口径、非 nationalize.io 全集，不收 count/name
// 明细；预测非事实。
import type { NationalizeNameCatalogCard } from './nationalize-name-catalog-card';
export interface NationalizeNameReadbackEntry { countryId: string; probability: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface NationalizeNameTrueReadback { source: 'nationalize-name'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NationalizeNameReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateNationalizeNameTrueReadback(card: NationalizeNameCatalogCard, rb: any): NationalizeNameTrueReadback {
  if (!rb || rb.source !== 'nationalize-name' || rb.trueReadback !== 'done') throw new Error('nationalize-name readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nationalize-name readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 261 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nationalize-name readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.countryId !== c.countryId || e.probability !== c.probability || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`nationalize-name readback entry mismatch ${e.countryId}`);
  });
  if (!String(rb.note).includes('?name=michael query scope') || !String(rb.note).includes('not whole nationalize.io') || !String(rb.note).includes('countryId/probability only') || !String(rb.note).includes('prediction not fact')) throw new Error('nationalize-name readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('nationalize-name readback accepted/price');
  return rb as NationalizeNameTrueReadback;
}
