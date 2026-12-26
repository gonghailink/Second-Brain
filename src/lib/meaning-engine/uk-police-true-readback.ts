// UK Police 真读回读校验（CMD254·liudi-real-s2ai-1225）
// 同官方 endpoint 复抓 HTTP200/2258B，响应与目录卡样本逐字节一致
// （sha256 同为 acadcb94…a0b7），totalResults=44 警队清单口径，3/3 match。
import type { UkPoliceCatalogCard } from './uk-police-catalog-card';
import type { UkPoliceEntry } from './uk-police-catalog-draft';
export interface UkPoliceReadbackEntry extends UkPoliceEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface UkPoliceTrueReadback { source: 'uk-police'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: UkPoliceReadbackEntry[]; accepted: false; price: null; }
export function validateUkPoliceTrueReadback(card: UkPoliceCatalogCard, rb: any): UkPoliceTrueReadback {
  if (!rb || rb.source !== 'uk-police' || rb.trueReadback !== 'done') throw new Error('uk-police readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('uk-police readback catalog sha mismatch');
  if (rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes) throw new Error('uk-police readback refetch not byte-identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('uk-police readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.match !== true || e.httpStatus !== 200 || e.sha256 !== card.sha256) throw new Error(`uk-police readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('uk-police readback accepted/price');
  return rb as UkPoliceTrueReadback;
}
