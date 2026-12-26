// ITIS 俗名检索许可/机构核查校验（CMD254·liudi-real-s6k46-1225）
// 许可 checked：官方 About 页明示 entire database is
// available for download and use under CC0 public domain，
// 数据多格式可下载；本门只收 commonName/language/tsn。
// commercialAll=true 仅源口径（≠已售/已验收）、
// attributionRequired=false（CC0 不强制署名）。
// ws_description 页本席空回复未绕；terms_of_use 404、
// USGS copyrights 页 403 均明标不绕。
// 机构 Integrated Taxonomic Information System (ITIS)。
export interface ItisCommonNameSearchLicenseCheck { source: 'itis-common-name-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateItisCommonNameSearchLicenseCheck(catalogSha256: string, lic: any): ItisCommonNameSearchLicenseCheck {
  if (!lic || lic.source !== 'itis-common-name-search' || lic.verdict !== 'checked') throw new Error('itis-common-name-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('itis-common-name-search license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('itis-common-name-search license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('entire database is available for download and use under CC0 public domain') || !String(lic.license).includes('commonName/language/tsn only')) throw new Error('itis-common-name-search license name');
  if (!String(lic.institution).includes('Integrated Taxonomic Information System')) throw new Error('itis-common-name-search institution');
  const urls = ['https://www.itis.gov/about_itis.html', 'https://www.itis.gov/web_service.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('itis-common-name-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('itis-common-name-search license accepted/price');
  return lic as ItisCommonNameSearchLicenseCheck;
}
