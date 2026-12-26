// Agify 姓名年龄预测 真读回读校验（CMD254·liudi-real-s2m57-1225）
// 复抓官方 api.agify.io?name[]=michael&name[]=mary
// &name[]=james，HTTP200 125B，sha 与目录卡全等
// 无漂移，name/age match 3/3，实查 3 个所查姓名；
// 接口未给预测总数字段(per-name count 为样本量
// 口径) refetchTotalResults=null 不垫数，
// ?name[]=michael&name[]=mary&name[]=james 口径、
// 非 agify.io 全集，不收 count 明细；预测非事实。
import type { AgifyNameAgeCatalogCard } from './agify-name-age-catalog-card';
export interface AgifyNameAgeReadbackEntry { name: string; age: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface AgifyNameAgeTrueReadback { source: 'agify-name-age'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: AgifyNameAgeReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateAgifyNameAgeTrueReadback(card: AgifyNameAgeCatalogCard, rb: any): AgifyNameAgeTrueReadback {
  if (!rb || rb.source !== 'agify-name-age' || rb.trueReadback !== 'done') throw new Error('agify-name-age readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('agify-name-age readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 125 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('agify-name-age readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.age !== c.age || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`agify-name-age readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('?name[]=michael&name[]=mary&name[]=james query scope') || !String(rb.note).includes('not whole agify.io') || !String(rb.note).includes('name/age only') || !String(rb.note).includes('prediction not fact')) throw new Error('agify-name-age readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('agify-name-age readback accepted/price');
  return rb as AgifyNameAgeTrueReadback;
}
