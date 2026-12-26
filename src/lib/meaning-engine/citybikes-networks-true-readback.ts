// CityBikes 全球共享单车网络真读回读校验（CMD254·liudi-real-s6e9-1225）
// 清单复抓 212315B sha 与目录卡全等、totalResults=753 未漂移
// （networks 数组长度全量清单口径，样本清单前三条非各网络站点
// 明细）；逐 id 官方 /v2/networks/{id} 真抓 3/3 HTTP200，
// id/name/city/country/company 与目录卡 match 3/3；
// 样本不收经纬度/href/gbfs_href/stations。
import type { CityBikesCatalogCard } from './citybikes-networks-catalog-card';
export interface CityBikesReadbackEntry { id: string; name: string; city: string; country: string; company: string[]; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CityBikesTrueReadback { source: 'citybikes-networks'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: CityBikesReadbackEntry[]; accepted: false; price: null; }
export function validateCityBikesTrueReadback(card: CityBikesCatalogCard, rb: any): CityBikesTrueReadback {
  if (!rb || rb.source !== 'citybikes-networks' || rb.trueReadback !== 'done') throw new Error('citybikes-networks readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('citybikes-networks readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 753 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('citybikes-networks readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.city !== c.city || e.country !== c.country || JSON.stringify(e.company) !== JSON.stringify(c.company) || 'latitude' in e || 'longitude' in e || 'href' in e || 'gbfs_href' in e || 'stations' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`citybikes-networks readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('citybikes-networks readback accepted/price');
  return rb as CityBikesTrueReadback;
}
