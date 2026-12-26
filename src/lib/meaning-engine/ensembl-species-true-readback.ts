// Ensembl 真读回读校验（CMD254·liudi-real-s1bx-1225）
// 官方 info/species 复抓 HTTP200 116351B（与目录卡同字节），
// sha 不同因 species 清单顺序不确定（顺序漂移如实登记不藏）；
// 按 name 查表 name/displayName/assembly/taxonId/division/release
// match 3/3，totalResults=356 数组长度清单口径，样本为目录卡
// 抓取前三条非全部物种明细；样本不收 aliases/groups 长表。
import type { EnsemblSpeciesCatalogCard } from './ensembl-species-catalog-card';
export interface EnsemblReadbackEntry { name: string; displayName: string; assembly: string; taxonId: string; division: string; release: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EnsemblTrueReadback { source: 'ensembl-species'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; trueReadback: 'done'; entries: EnsemblReadbackEntry[]; accepted: false; price: null; }
export const ENSEMBL_REFETCH_SHA256 = '4cee85b8e8a53a87f0851ef62f9fe4de455a57c63f004adcadd3914135b5b5a2';
export function validateEnsemblTrueReadback(card: EnsemblSpeciesCatalogCard, rb: any): EnsemblTrueReadback {
  if (!rb || rb.source !== 'ensembl-species' || rb.trueReadback !== 'done') throw new Error('ensembl readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ensembl readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 356 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ensembl readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.displayName !== c.displayName || e.assembly !== c.assembly || e.taxonId !== c.taxonId || e.division !== c.division || e.release !== c.release || 'aliases' in e || 'groups' in e || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== ENSEMBL_REFETCH_SHA256) throw new Error(`ensembl readback entry mismatch ${e.name}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ensembl readback accepted/price');
  return rb as EnsemblTrueReadback;
}
