// Genderize 姓名性别预测 真读回读校验（CMD254·liudi-real-s6k66-1225）
// 复抓官方 api.genderize.io?name[]=michael&name[]=mary
// &name[]=james，HTTP200 206B，sha 与目录卡全等
// 无漂移，name/gender/probability match 3/3，
// 实查 3 个所查姓名；接口未给预测总数字段
// (per-name count 为样本量口径)
// refetchTotalResults=null 不垫数，
// ?name[]=michael&name[]=mary&name[]=james 口径、
// 非 genderize.io 全集，不收 count 明细；预测非事实。
import type { GenderizeNameGenderCatalogCard } from './genderize-name-gender-catalog-card';
export interface GenderizeNameGenderReadbackEntry { name: string; gender: string; probability: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GenderizeNameGenderTrueReadback { source: 'genderize-name-gender'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GenderizeNameGenderReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateGenderizeNameGenderTrueReadback(card: GenderizeNameGenderCatalogCard, rb: any): GenderizeNameGenderTrueReadback {
  if (!rb || rb.source !== 'genderize-name-gender' || rb.trueReadback !== 'done') throw new Error('genderize-name-gender readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('genderize-name-gender readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 206 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('genderize-name-gender readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.gender !== c.gender || e.probability !== c.probability || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`genderize-name-gender readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('?name[]=michael&name[]=mary&name[]=james query scope') || !String(rb.note).includes('not whole genderize.io') || !String(rb.note).includes('name/gender/probability only') || !String(rb.note).includes('prediction not fact')) throw new Error('genderize-name-gender readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('genderize-name-gender readback accepted/price');
  return rb as GenderizeNameGenderTrueReadback;
}
