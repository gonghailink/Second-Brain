// Open-Meteo 地理编码许可/机构核查校验（CMD254·liudi-real-s2h8-1225）
// 许可 checked-restricted：官方 Terms 明示免费 API 仅供非商用、
// CC-BY 4.0 许可须署名，地理编码文档 Attribution 明示地点数据
// 基于 GeoNames；商用须 customer API key。故 commercialAll=false、
// attributionRequired=true，商用停报掌舵人。机构：Open-Meteo
// (open-meteo.com, Bürglen, Switzerland)（Terms 页佐证）。
export interface OpenMeteoGeocodingLicenseCheck { source: 'openmeteo-geocoding'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenMeteoGeocodingLicenseCheck(catalogSha256: string, lic: any): OpenMeteoGeocodingLicenseCheck {
  if (!lic || lic.source !== 'openmeteo-geocoding' || lic.verdict !== 'checked-restricted') throw new Error('openmeteo-geocoding license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openmeteo-geocoding license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('openmeteo-geocoding license commercial/attribution');
  if (!String(lic.license).includes('non-commercial') || !String(lic.license).includes('CC-BY 4.0') || !String(lic.license).includes('GeoNames')) throw new Error('openmeteo-geocoding license name');
  if (!String(lic.institution).includes('Open-Meteo')) throw new Error('openmeteo-geocoding institution');
  const urls = ['https://open-meteo.com/en/docs/geocoding-api', 'https://open-meteo.com/en/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openmeteo-geocoding license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openmeteo-geocoding license accepted/price');
  return lic as OpenMeteoGeocodingLicenseCheck;
}
