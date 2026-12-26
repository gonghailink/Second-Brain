// Dog API 犬种真读回读校验（CMD254·liudi-real-s2e6-1225）
// 清单复抓 20362B sha 与目录卡全等、totalResults=283 未漂移
// （meta.pagination.records 犬种清单口径，样本清单前三条
// 非全部犬种明细）；逐 id 官方 /api/v2/breeds/{id} 真抓
// 3/3 HTTP200，id/name/lifeMin/lifeMax/hypoallergenic 与
// 目录卡 match 3/3；样本不收 description/weight/
// relationships/links。
import type { DogapiBreedsCatalogCard } from './dogapi-breeds-catalog-card';
export interface DogapiBreedsReadbackEntry { id: string; name: string; lifeMin: number; lifeMax: number; hypoallergenic: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DogapiBreedsTrueReadback { source: 'dogapi-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: DogapiBreedsReadbackEntry[]; accepted: false; price: null; }
export function validateDogapiBreedsTrueReadback(card: DogapiBreedsCatalogCard, rb: any): DogapiBreedsTrueReadback {
  if (!rb || rb.source !== 'dogapi-breeds' || rb.trueReadback !== 'done') throw new Error('dogapi-breeds readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('dogapi-breeds readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 283 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('dogapi-breeds readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.lifeMin !== c.lifeMin || e.lifeMax !== c.lifeMax || e.hypoallergenic !== c.hypoallergenic || 'description' in e || 'weight' in e || 'relationships' in e || 'links' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`dogapi-breeds readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('dogapi-breeds readback accepted/price');
  return rb as DogapiBreedsTrueReadback;
}
