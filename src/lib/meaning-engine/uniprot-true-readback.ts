// UniProt 真读回读校验（CMD254·liudi-real-s6aj-1225）
// 逐 accession 官方 rest.uniprot.org/uniprotkb/search?query=accession: 真抓，
// 目录卡全字段 match 3/3（accession/id/蛋白名/基因/物种/taxon/长度）。
import type { UniprotCatalogCard } from './uniprot-catalog-card';
import type { UniprotEntry } from './uniprot-catalog-draft';
export interface UniprotReadbackEntry extends UniprotEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface UniprotTrueReadback { source: 'uniprot'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: UniprotReadbackEntry[]; accepted: false; price: null; }
export function validateUniprotTrueReadback(card: UniprotCatalogCard, rb: any): UniprotTrueReadback {
  if (!rb || rb.source !== 'uniprot' || rb.trueReadback !== 'done') throw new Error('uniprot readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('uniprot readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('uniprot readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.accession !== c.accession || e.uniprotkbId !== c.uniprotkbId || e.proteinName !== c.proteinName || e.gene !== c.gene || e.organism !== c.organism || e.taxonId !== c.taxonId || e.length !== c.length || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`uniprot readback entry mismatch ${e.accession}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('uniprot readback accepted/price');
  return rb as UniprotTrueReadback;
}
