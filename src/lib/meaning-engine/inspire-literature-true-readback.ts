// INSPIRE 真读回读校验（CMD254·liudi-real-s2bo-1225）
// 逐 id 官方 inspirehep.net/api/literature/{id} 复抓 3/3 HTTP200
// （79965/5807/59746B），id/controlNumber/title/year/documentType/doi
// 与目录卡全字段 match 3/3；totalResults=118 仍为 hits.total、
// q=title:climate 查询口径，样本为第一页三条，非全部 INSPIRE 文献明细；
// 样本不收作者。
import type { InspireLiteratureCatalogCard } from './inspire-literature-catalog-card';
export interface InspireReadbackEntry { id: string; controlNumber: number; title: string; year: number; documentType: string; doi: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface InspireTrueReadback { source: 'inspire-literature'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: InspireReadbackEntry[]; accepted: false; price: null; }
export function validateInspireTrueReadback(card: InspireLiteratureCatalogCard, rb: any): InspireTrueReadback {
  if (!rb || rb.source !== 'inspire-literature' || rb.trueReadback !== 'done') throw new Error('inspire readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('inspire readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('inspire readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.controlNumber !== c.controlNumber || e.title !== c.title || e.year !== c.year || e.documentType !== c.documentType || e.doi !== c.doi || 'author' in e || 'authors' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`inspire readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('inspire readback accepted/price');
  return rb as InspireTrueReadback;
}
