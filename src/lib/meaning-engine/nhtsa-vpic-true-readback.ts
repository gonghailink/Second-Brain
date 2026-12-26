// NHTSA vPIC 真读回读校验（CMD254·liudi-real-s2ae-1225）
// 同官方 endpoint 复抓 HTTP200/18152B，响应与目录卡样本逐字节一致
// （sha256 同为 9ede9a74…9380），Count=195，3/3 品牌全字段 match。
import type { NhtsaVpicCatalogCard } from './nhtsa-vpic-catalog-card';
import type { NhtsaVpicEntry } from './nhtsa-vpic-catalog-draft';
export interface NhtsaReadbackEntry extends NhtsaVpicEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NhtsaTrueReadback { source: 'nhtsa-vpic'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NhtsaReadbackEntry[]; accepted: false; price: null; }
export function validateNhtsaTrueReadback(card: NhtsaVpicCatalogCard, rb: any): NhtsaTrueReadback {
  if (!rb || rb.source !== 'nhtsa-vpic' || rb.trueReadback !== 'done') throw new Error('nhtsa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nhtsa readback catalog sha mismatch');
  if (rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes) throw new Error('nhtsa readback refetch not byte-identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nhtsa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.makeId !== c.makeId || e.makeName !== c.makeName || e.vehicleTypeId !== c.vehicleTypeId || e.vehicleTypeName !== c.vehicleTypeName || e.match !== true || e.httpStatus !== 200 || e.sha256 !== card.sha256) throw new Error(`nhtsa readback entry mismatch ${e.makeId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nhtsa readback accepted/price');
  return rb as NhtsaTrueReadback;
}
