// KEGG 人类通路真读回读校验（CMD254·liudi-real-s6k50-1225）
// 复抓官方 list/pathway/hsa，HTTP200 22,213B，sha 与
// 目录卡全等无漂移，id/name match 3/3，实查 373 行
// 通路；接口未给总数字段 refetchTotalResults=null
// 不垫数，list/pathway/hsa 口径、非 KEGG 全集，样本
// 前三非全部明细，只收 id/name，不收通路图/基因/
// 化合物明细。
import type { KeggPathwayHsaCatalogCard } from './kegg-pathway-hsa-catalog-card';
export interface KeggPathwayHsaReadbackEntry { id: string; name: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface KeggPathwayHsaTrueReadback { source: 'kegg-pathway-hsa'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchObservedPathways: 373; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: KeggPathwayHsaReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateKeggPathwayHsaTrueReadback(card: KeggPathwayHsaCatalogCard, rb: any): KeggPathwayHsaTrueReadback {
  if (!rb || rb.source !== 'kegg-pathway-hsa' || rb.trueReadback !== 'done') throw new Error('kegg-pathway-hsa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('kegg-pathway-hsa readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchObservedPathways !== 373 || rb.refetchBytes !== 22213 || rb.refetchSha256 !== '9f7233e5aeb75087a33a265905992ca580f83f263985e5d289559aa089851c3a' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('kegg-pathway-hsa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`kegg-pathway-hsa readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('list/pathway/hsa') || !String(rb.note).includes('not whole KEGG') || !String(rb.note).includes('id/name only')) throw new Error('kegg-pathway-hsa readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('kegg-pathway-hsa readback accepted/price');
  return rb as KeggPathwayHsaTrueReadback;
}
