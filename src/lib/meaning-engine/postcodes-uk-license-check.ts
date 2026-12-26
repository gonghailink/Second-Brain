// Postcodes.io 英国邮编许可/机构核查校验（CMD254·liudi-real-s6k7-1225）
// 许可 checked-restricted：源码 MIT；GB 邮编数据 OS OpenData
// 许可（署名 Crown copyright 等声明），NI「BT」邮编 ONSPD
// 许可、非商用免费、商用须 NI Land & Property Services 许可
// → 全英口径 commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构：Postcodes.io / Ideal Postcodes，
// 数据源 ONS Postcode Directory / Ordnance Survey。
export interface PostcodesLicenseCheck { source: 'postcodes-uk'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePostcodesLicenseCheck(catalogSha256: string, lic: any): PostcodesLicenseCheck {
  if (!lic || lic.source !== 'postcodes-uk' || lic.verdict !== 'checked-restricted') throw new Error('postcodes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('postcodes license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('postcodes license commercial/attribution');
  if (!String(lic.license).includes('OS OpenData') || !String(lic.license).includes('attribution required') || !String(lic.license).includes('not unconditional')) throw new Error('postcodes license name');
  if (!String(lic.institution).includes('Postcodes.io') || !String(lic.institution).includes('Ideal Postcodes')) throw new Error('postcodes institution');
  const urls = ['https://postcodes.io/docs/licences', 'https://postcodes.io/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('postcodes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('postcodes license accepted/price');
  return lic as PostcodesLicenseCheck;
}
