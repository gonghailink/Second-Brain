// NOAA SWPC 许可/机构核查校验（CMD254·liudi-real-s1c9-1225）
// 许可 checked：weather.gov/disclaimer 明示 NWS 信息 public
// domain（另有标注除外），可无偿用于任何合法目的；不得称己有、
// 暗示 NOAA/NWS 背书、改后冒充官方材料。commercialAll=true
// 仅指本源 SWPC/NWS 警报信息范围，attributionRequired=false，
// 不冒充已售卖/已验收。机构：Space Weather Prediction Center
// (SWPC), National Centers for Environmental Prediction, National
// Weather Service, NOAA（swpc.noaa.gov 首页明示，现重定向
// spaceweather.gov；about-us 探针 404、noaa.gov/disclaimer 探针
// 403 如实未绕）。
export interface SwpcLicenseCheck { source: 'swpc-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSwpcLicenseCheck(catalogSha256: string, lic: any): SwpcLicenseCheck {
  if (!lic || lic.source !== 'swpc-alerts' || lic.verdict !== 'checked') throw new Error('swpc license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('swpc license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('swpc license commercial/attribution');
  if (!String(lic.license).includes('public domain')) throw new Error('swpc license name');
  if (!String(lic.institution).includes('Space Weather Prediction Center') || !String(lic.institution).includes('National Weather Service')) throw new Error('swpc institution');
  const urls = ['https://www.swpc.noaa.gov/', 'https://www.weather.gov/disclaimer'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('swpc license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('swpc license accepted/price');
  return lic as SwpcLicenseCheck;
}
