// Hipolabs Universities 真读回读校验（CMD254·liudi-real-s1i1-1225）
// 官方端点复抓 HTTP200 60856B sha 与目录卡全等、
// totalResults=321（返回数组长度、country=Germany 口径）未漂移；
// 前三条 name/alphaTwoCode/country/stateProvince/domainCount/
// firstDomain 与目录卡 match 3/3；样本不收 web_pages/domains。
import type { HipolabsUniversitiesCatalogCard } from './hipolabs-universities-catalog-card';
export interface HipolabsUniversitiesReadbackEntry { name: string; alphaTwoCode: string; country: string; stateProvince: string | null; domainCount: number; firstDomain: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HipolabsUniversitiesTrueReadback { source: 'hipolabs-universities'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: HipolabsUniversitiesReadbackEntry[]; accepted: false; price: null; }
export function validateHipolabsUniversitiesTrueReadback(card: HipolabsUniversitiesCatalogCard, rb: any): HipolabsUniversitiesTrueReadback {
  if (!rb || rb.source !== 'hipolabs-universities' || rb.trueReadback !== 'done') throw new Error('hipolabs-universities readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('hipolabs-universities readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 321 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hipolabs-universities readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.alphaTwoCode !== c.alphaTwoCode || e.country !== c.country || e.stateProvince !== c.stateProvince || e.domainCount !== c.domainCount || e.firstDomain !== c.firstDomain || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`hipolabs-universities readback entry mismatch ${e.name}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('hipolabs-universities readback accepted/price');
  return rb as HipolabsUniversitiesTrueReadback;
}
