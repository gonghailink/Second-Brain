// Sunrise-Sunset 许可/机构核查校验（CMD254·liudi-real-s3h7-1225）
// 许可 checked-restricted：官网 sunrise-sunset.org/api 明示
// API free to use、无 sign up/API key、合理量免费，但
// attribution required（展示数据处须可见链接
// sunrise-sunset.org）；官网未给一揽子商用再分发声明。
// 故 commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构：Sunrise-Sunset.org。
export interface SunriseSunsetLicenseCheck { source: 'sunrisesunset-solar'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSunriseSunsetLicenseCheck(catalogSha256: string, lic: any): SunriseSunsetLicenseCheck {
  if (!lic || lic.source !== 'sunrisesunset-solar' || lic.verdict !== 'checked-restricted') throw new Error('sunrisesunset-solar license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('sunrisesunset-solar license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('sunrisesunset-solar license commercial/attribution');
  if (!String(lic.license).includes('Sunrise-Sunset.org') || !String(lic.license).includes('attribution required') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('sunrisesunset-solar license name');
  if (!String(lic.institution).includes('Sunrise-Sunset.org')) throw new Error('sunrisesunset-solar institution');
  const urls = ['https://sunrise-sunset.org/api'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('sunrisesunset-solar license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('sunrisesunset-solar license accepted/price');
  return lic as SunriseSunsetLicenseCheck;
}
