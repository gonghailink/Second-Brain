// Zippopotam 邮编真读回读校验（CMD254·liudi-real-s2i3-1225）
// 官方端点复抓 HTTP200 10747B sha 与目录卡全等、
// totalResults=104（places 数组长度、us/ca/los angeles 口径）未漂移；
// 前三条 postCode/placeName/state/stateAbbreviation/country/
// countryAbbreviation 与目录卡 match 3/3；样本不收精确经纬度。
import type { ZippopotamPostalCatalogCard } from './zippopotam-postal-catalog-card';
export interface ZippopotamPostalReadbackEntry { postCode: string; placeName: string; state: string; stateAbbreviation: string; country: string; countryAbbreviation: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ZippopotamPostalTrueReadback { source: 'zippopotam-postal'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: ZippopotamPostalReadbackEntry[]; accepted: false; price: null; }
export function validateZippopotamPostalTrueReadback(card: ZippopotamPostalCatalogCard, rb: any): ZippopotamPostalTrueReadback {
  if (!rb || rb.source !== 'zippopotam-postal' || rb.trueReadback !== 'done') throw new Error('zippopotam-postal readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('zippopotam-postal readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 104 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('zippopotam-postal readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.postCode !== c.postCode || e.placeName !== c.placeName || e.state !== c.state || e.stateAbbreviation !== c.stateAbbreviation || e.country !== c.country || e.countryAbbreviation !== c.countryAbbreviation || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`zippopotam-postal readback entry mismatch ${e.postCode}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('zippopotam-postal readback accepted/price');
  return rb as ZippopotamPostalTrueReadback;
}
