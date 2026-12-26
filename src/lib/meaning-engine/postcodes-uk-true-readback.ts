// Postcodes.io 英国邮编真读回读校验（CMD254·liudi-real-s6k7-1225）
// 复抓官方端点 postcodes?q=SW1A HTTP200 19234B，sha 与目录卡
// 全等无漂移，身份 match 3/3；接口未给总数 totalResults=null
// 不垫数；样本只收 postcode/country/region/adminDistrict/
// outcode/incode，不收经纬度/坐标/选区明细。
import type { PostcodesUkCatalogCard } from './postcodes-uk-catalog-card';
export interface PostcodesReadbackEntry { postcode: string; country: string; region: string; adminDistrict: string; outcode: string; incode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PostcodesTrueReadback { source: 'postcodes-uk'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: PostcodesReadbackEntry[]; accepted: false; price: null; }
export function validatePostcodesTrueReadback(card: PostcodesUkCatalogCard, rb: any): PostcodesTrueReadback {
  if (!rb || rb.source !== 'postcodes-uk' || rb.trueReadback !== 'done') throw new Error('postcodes readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('postcodes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 19234 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('postcodes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.postcode !== c.postcode || e.country !== c.country || e.region !== c.region || e.adminDistrict !== c.adminDistrict || e.outcode !== c.outcode || e.incode !== c.incode || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`postcodes readback entry mismatch ${e.postcode}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('postcodes readback accepted/price');
  return rb as PostcodesTrueReadback;
}
