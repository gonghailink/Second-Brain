// Cleveland Museum of Art 真读回读校验（CMD254·liudi-real-s3ak-1225）
// 逐 id 官方 openaccess-api.clevelandart.org/api/artworks/{id} 真抓，
// 目录卡全字段 match 3/3（id/登录号/题名/作者/年代/部门/CC0 状态）。
import type { ClevelandArtCatalogCard } from './cleveland-art-catalog-card';
import type { ClevelandArtEntry } from './cleveland-art-catalog-draft';
export interface ClevelandArtReadbackEntry extends ClevelandArtEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface ClevelandArtTrueReadback { source: 'cleveland-museum-of-art'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: ClevelandArtReadbackEntry[]; accepted: false; price: null; }
export function validateClevelandArtTrueReadback(card: ClevelandArtCatalogCard, rb: any): ClevelandArtTrueReadback {
  if (!rb || rb.source !== 'cleveland-museum-of-art' || rb.trueReadback !== 'done') throw new Error('cleveland-art readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('cleveland-art readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cleveland-art readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.accessionNumber !== c.accessionNumber || e.title !== c.title || e.creator !== c.creator || e.creationDate !== c.creationDate || e.department !== c.department || e.shareLicenseStatus !== c.shareLicenseStatus || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`cleveland-art readback entry mismatch ${e.accessionNumber}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cleveland-art readback accepted/price');
  return rb as ClevelandArtTrueReadback;
}
