// Wikidata 真读回读校验（CMD254·liudi-real-s1an-1225）
// 逐 QID 官方 wbgetentities labels|descriptions en 真抓 3/3 HTTP200，
// label/description 与目录卡全字段 match 3/3。
import type { WikidataCatalogCard } from './wikidata-catalog-card';
import type { WikidataEntry } from './wikidata-catalog-draft';
export interface WikidataReadbackEntry extends WikidataEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface WikidataTrueReadback { source: 'wikidata'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: WikidataReadbackEntry[]; accepted: false; price: null; }
export function validateWikidataTrueReadback(card: WikidataCatalogCard, rb: any): WikidataTrueReadback {
  if (!rb || rb.source !== 'wikidata' || rb.trueReadback !== 'done') throw new Error('wikidata readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('wikidata readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('wikidata readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.label !== c.label || e.description !== c.description || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`wikidata readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('wikidata readback accepted/price');
  return rb as WikidataTrueReadback;
}
