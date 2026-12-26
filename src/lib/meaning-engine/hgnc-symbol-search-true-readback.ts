// HGNC 人类基因符号检索真读回读校验（CMD254·liudi-real-s3k38-1225）
// 复抓官方 REST symbol=BRCA* 查询，HTTP200 397B，sha 与目录卡全等
// 无漂移；symbol/hgncId/score match 3/3。totalResults=5 接口明示
// numFound=5，BRCA* 检索口径、非 HGNC 全集，样本前三非全部明细，
// 不收基因全名/位点/别名/外部 ID。
import type { HgncSymbolSearchCatalogCard } from './hgnc-symbol-search-catalog-card';
export interface HgncSymbolSearchReadbackEntry { symbol: string; hgncId: string; score: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HgncSymbolSearchTrueReadback { source: 'hgnc-symbol-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 5; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: HgncSymbolSearchReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateHgncSymbolSearchTrueReadback(card: HgncSymbolSearchCatalogCard, rb: any): HgncSymbolSearchTrueReadback {
  if (!rb || rb.source !== 'hgnc-symbol-search' || rb.trueReadback !== 'done') throw new Error('hgnc-symbol-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('hgnc-symbol-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 5 || rb.refetchBytes !== 397 || rb.refetchSha256 !== 'b2a30ccc5df7f6a60d4f9c062a138622d8c9aa2d24af271d3e3514f5dd0bd5db' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hgnc-symbol-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.symbol !== c.symbol || e.hgncId !== c.hgncId || e.score !== c.score || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`hgnc-symbol-search readback entry mismatch ${e.symbol}`);
  });
  if (!String(rb.note).includes('numFound=5') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not HGNC universe')) throw new Error('hgnc-symbol-search readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('hgnc-symbol-search readback accepted/price');
  return rb as HgncSymbolSearchTrueReadback;
}
