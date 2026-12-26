// UK Police 许可/机构核查校验（CMD254·liudi-real-s2ai-1225）
// 机构：data.police.uk About 明示 Publisher: Single Online Home
// National Digital Team；首页明示 open data about crime and policing
// in England, Wales and Northern Ireland。
// 许可 checked：首页明示 "All the data on this site is made available
// under the Open Government Licence v3.0"，About 明示 licence OGL
// v3.0；OGL v3.0 允许 exploit commercially and non-commercially，
// 须署名。commercialAll=true 仅指本源许可，不冒充已售卖/已验收。
export interface UkPoliceLicenseCheck { source: 'uk-police'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUkPoliceLicenseCheck(catalogSha256: string, lic: any): UkPoliceLicenseCheck {
  if (!lic || lic.source !== 'uk-police' || lic.verdict !== 'checked') throw new Error('uk-police license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('uk-police license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('uk-police license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence v3.0')) throw new Error('uk-police license name');
  if (!String(lic.institution).includes('Single Online Home National Digital Team')) throw new Error('uk-police institution');
  const urls = ['https://data.police.uk/', 'https://data.police.uk/about/', 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('uk-police license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('uk-police license accepted/price');
  return lic as UkPoliceLicenseCheck;
}
