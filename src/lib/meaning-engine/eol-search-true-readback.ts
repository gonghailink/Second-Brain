// EOL 生命百科分类搜索真读回读校验（CMD254·liudi-real-s1m18-1225）
// 复抓官方端点 search q=Panthera leo page=1，HTTP200 6823B，
// sha 与目录卡全等无漂移；身份 id/title match 3/3。
// totalResults=155 为查询 Panthera leo 命中口径、非 EOL 全集，
// 样本前三条非全部明细，不收 link/content 摘要。
import type { EolCatalogCard } from './eol-search-catalog-card';
export interface EolReadbackEntry { id: number; title: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EolTrueReadback { source: 'eol-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EolReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEolTrueReadback(card: EolCatalogCard, rb: any): EolTrueReadback {
  if (!rb || rb.source !== 'eol-search' || rb.trueReadback !== 'done') throw new Error('eol readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('eol readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 155 || rb.refetchBytes !== 6823 || rb.refetchSha256 !== '218436953c1432490d95b0e885a75afac52d9b23c47c13b2a4d9420324576c49' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('eol readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`eol readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=155') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not EOL whole catalogue')) throw new Error('eol readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('eol readback accepted/price');
  return rb as EolTrueReadback;
}
