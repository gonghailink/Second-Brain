// NASA 真读回读校验（CMD254·liudi-real-s6ab-1225）
// 逐 nasa_id 官方 images-api.nasa.gov/search?nasa_id={id} 真抓，目录卡全字段 match 3/3。
import type { NasaImagesCatalogCard } from './nasa-images-catalog-card';
import type { NasaImagesEntry } from './nasa-images-catalog-draft';
export interface NasaReadbackEntry extends NasaImagesEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NasaTrueReadback { source: 'nasa-images'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: NasaReadbackEntry[]; accepted: false; price: null; }
export function validateNasaTrueReadback(card: NasaImagesCatalogCard, rb: any): NasaTrueReadback {
  if (!rb || rb.source !== 'nasa-images' || rb.trueReadback !== 'done') throw new Error('nasa readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nasa readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nasa readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.nasaId !== c.nasaId || e.title !== c.title || e.dateCreated !== c.dateCreated || e.center !== c.center || e.mediaType !== c.mediaType || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`nasa readback entry mismatch ${e.nasaId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nasa readback accepted/price');
  return rb as NasaTrueReadback;
}
