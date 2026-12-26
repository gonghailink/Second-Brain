// NWS 许可核查校验（CMD254·liudi-real-s1x-1225）
// weather.gov/disclaimer：NWS 信息 public domain（另有标注除外），
// 可无偿用于任何合法目的；不得称己有、暗示 NOAA/NWS 背书、
// 改后冒充官方材料。commercialAll=true 仅指本源许可。
export interface NwsLicenseCheck { source: 'nws-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNwsLicenseCheck(catalogSha256: string, lic: any): NwsLicenseCheck {
  if (!lic || lic.source !== 'nws-alerts' || lic.verdict !== 'checked') throw new Error('nws license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nws license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('nws license commercial/attribution');
  if (!String(lic.license).includes('public domain')) throw new Error('nws license name');
  const urls = ['https://www.weather.gov/disclaimer'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nws license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nws license accepted/price');
  return lic as NwsLicenseCheck;
}
