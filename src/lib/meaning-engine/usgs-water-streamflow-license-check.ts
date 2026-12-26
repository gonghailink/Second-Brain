// USGS 水文站流量许可/机构核查校验（CMD254·liudi-real-s2m34-1225）
// 许可 checked-restricted：官方 Water Services 页实读（首页、
// Instantaneous Values 详情、api.waterdata.usgs.gov）明示 USGS
// 经 REST API 提供水文数据、最新数据 provisional subject to
// revision；USGS copyrights-and-credits 页本席 HTTP403 未绕，
// 可达官方页未读得 blanket 商用再分发许可，故不假设 blanket
// 商用：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。机构 U.S. Geological Survey
// (USGS)，美国内政部，官方美国政府网站。
export interface UsgsWaterStreamflowLicenseCheck { source: 'usgs-water-streamflow'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUsgsWaterStreamflowLicenseCheck(catalogSha256: string, lic: any): UsgsWaterStreamflowLicenseCheck {
  if (!lic || lic.source !== 'usgs-water-streamflow' || lic.verdict !== 'checked-restricted') throw new Error('usgs-water-streamflow license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('usgs-water-streamflow license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('usgs-water-streamflow license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('provisional') || !String(lic.license).includes('HTTP403') || !String(lic.license).includes('no blanket')) throw new Error('usgs-water-streamflow license name');
  if (!String(lic.institution).includes('U.S. Geological Survey') || !String(lic.institution).includes('Department of the Interior')) throw new Error('usgs-water-streamflow institution');
  const urls = ['https://waterservices.usgs.gov/', 'https://waterservices.usgs.gov/docs/instantaneous-values/instantaneous-values-details/', 'https://api.waterdata.usgs.gov/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('usgs-water-streamflow license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('usgs-water-streamflow license accepted/price');
  return lic as UsgsWaterStreamflowLicenseCheck;
}
