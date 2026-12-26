// AWC METAR 许可/机构核查校验（CMD254·liudi-real-s6bd-1225）
// 许可 checked：weather.gov/disclaimer 明示 NWS 信息 public
// domain（另有标注除外），可无偿用于任何合法目的；不得称己有、
// 暗示 NOAA/NWS 背书、改后冒充官方材料。commercialAll=true
// 仅指本源 NWS/AWC 信息范围，attributionRequired=false，
// 不冒充已售卖/已验收。机构：Aviation Weather Center (AWC),
// National Weather Service, NOAA（aviationweather.gov 首页明示）。
export interface AwcMetarLicenseCheck { source: 'awc-metar'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateAwcMetarLicenseCheck(catalogSha256: string, lic: any): AwcMetarLicenseCheck {
  if (!lic || lic.source !== 'awc-metar' || lic.verdict !== 'checked') throw new Error('awc-metar license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('awc-metar license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('awc-metar license commercial/attribution');
  if (!String(lic.license).includes('public domain')) throw new Error('awc-metar license name');
  if (!String(lic.institution).includes('Aviation Weather Center') || !String(lic.institution).includes('National Weather Service')) throw new Error('awc-metar institution');
  const urls = ['https://aviationweather.gov/', 'https://www.weather.gov/disclaimer'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('awc-metar license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('awc-metar license accepted/price');
  return lic as AwcMetarLicenseCheck;
}
