// UN SDG 许可/机构核查校验（CMD254·liudi-real-s6bx-1225）
// 许可 checked-restricted：官方 SDG Indicators 站载 © United Nations
// 并链 Terms of Use，未见 SDG 目标目录开放/一揽子商用再分发许可；
// UN Terms of Use 页探针 HTTP403 如实登记不绕。
// commercialAll=false、attributionRequired=true，商用停报掌舵人。
// 机构：United Nations Statistics Division (UNSD)，DESA 下属，
// SDG Indicators 站由 UNSD 维护，API 题 UNSD SDGs API。
export interface UnSdgLicenseCheck { source: 'un-sdg-goals'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUnSdgLicenseCheck(catalogSha256: string, lic: any): UnSdgLicenseCheck {
  if (!lic || lic.source !== 'un-sdg-goals' || lic.verdict !== 'checked-restricted') throw new Error('un-sdg license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('un-sdg license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('un-sdg license commercial/attribution');
  if (!String(lic.license).includes('United Nations') || !String(lic.license).includes('Terms of Use')) throw new Error('un-sdg license name');
  if (!String(lic.institution).includes('Statistics Division (UNSD)')) throw new Error('un-sdg institution');
  const urls = ['https://unstats.un.org/sdgs/', 'https://unstats.un.org/sdgapi/swagger/index.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('un-sdg license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('un-sdg license accepted/price');
  return lic as UnSdgLicenseCheck;
}
