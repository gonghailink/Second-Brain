// Socrata 目录发现真读回读校验（CMD254·liudi-real-s2m6-1225）
// 复抓官方端点 /api/catalog/v1?limit=3 HTTP200 42053B 同字节数，
// 身份 id/name/type/domain match 3/3；Dallas updatedAt 实时漂移
// 如实记（非身份），sha 因漂移不同；resultSetSize=10000 目录
// 检索口径非全集；样本不收 description/columns/owner。
import type { SocrataCatalogCard } from './socrata-catalog-catalog-card';
export interface SocrataReadbackEntry { id: string; name: string; type: string; domain: string; refetchUpdatedAt: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SocrataTrueReadback { source: 'socrata-catalog'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 10000; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: SocrataReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateSocrataTrueReadback(card: SocrataCatalogCard, rb: any): SocrataTrueReadback {
  if (!rb || rb.source !== 'socrata-catalog' || rb.trueReadback !== 'done') throw new Error('socrata readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('socrata readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 10000 || rb.refetchBytes !== 42053 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== '4b7925ac9ab2ffb5275c2a4a743b923569cfe7afe036ae7c9796e00a4fe2ccf7' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('socrata readback counts');
  const expectedUpdated = ['2026-12-25T03:08:01.000Z', '2026-12-24T13:17:31.000Z', '2026-12-24T20:30:09.000Z'];
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.type !== c.type || e.domain !== c.domain || e.refetchUpdatedAt !== expectedUpdated[i] || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`socrata readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('03:04:01') || !String(rb.note).includes('resultSetSize')) throw new Error('socrata readback drift note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('socrata readback accepted/price');
  return rb as SocrataTrueReadback;
}
