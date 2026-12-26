// LanguageTool 语言目录 真读回读校验（CMD254·liudi-real-s1m67-1225）
// 复抓 api.languagetool.org/v2/languages，HTTP200
// 3425B，sha 与目录卡全等无漂移，name/code/longCode
// match 3/3，实查数组长 62 样本前三；裸数组接口未给
// 总数字段 refetchTotalResults=null 不垫数，
// /v2/languages 口径、非 LanguageTool 全集。
import type { LanguagetoolLanguagesCatalogCard } from './languagetool-languages-catalog-card';
export interface LanguagetoolLanguagesReadbackEntry { name: string; code: string; longCode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface LanguagetoolLanguagesTrueReadback { source: 'languagetool-languages'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: LanguagetoolLanguagesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateLanguagetoolLanguagesTrueReadback(card: LanguagetoolLanguagesCatalogCard, rb: any): LanguagetoolLanguagesTrueReadback {
  if (!rb || rb.source !== 'languagetool-languages' || rb.trueReadback !== 'done') throw new Error('languagetool-languages readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('languagetool-languages readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 3425 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('languagetool-languages readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.code !== c.code || e.longCode !== c.longCode || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`languagetool-languages readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('/v2/languages query scope') || !String(rb.note).includes('not whole LanguageTool') || !String(rb.note).includes('name/code/longCode only')) throw new Error('languagetool-languages readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('languagetool-languages readback accepted/price');
  return rb as LanguagetoolLanguagesTrueReadback;
}
