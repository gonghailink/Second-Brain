// GeoNet 地震许可/机构核查校验（CMD254·liudi-real-s1m39-1225）
// 许可 checked：官方 about 页与 API 文档页脚明示 GeoNet
// content is copyright Earth Sciences New Zealand and is
// licensed under a Creative Commons Attribution 3.0 New
// Zealand License (CC BY 3.0 NZ)；本门只收
// publicID/time/magnitude/mmi/locality。
// commercialAll=true 仅源口径（≠已售/已验收）、
// attributionRequired=true（CC BY 须署名）。
// about/data、policy/data 页本席 HTTP404 明标不绕。
// 机构 GeoNet (Earth Sciences New Zealand)。
export interface GeonetQuakesLicenseCheck { source: 'geonet-quakes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGeonetQuakesLicenseCheck(catalogSha256: string, lic: any): GeonetQuakesLicenseCheck {
  if (!lic || lic.source !== 'geonet-quakes' || lic.verdict !== 'checked') throw new Error('geonet-quakes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('geonet-quakes license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('geonet-quakes license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('Creative Commons Attribution 3.0 New Zealand License') || !String(lic.license).includes('publicID/time/magnitude/mmi/locality only')) throw new Error('geonet-quakes license name');
  if (!String(lic.institution).includes('GeoNet') || !String(lic.institution).includes('Earth Sciences New Zealand')) throw new Error('geonet-quakes institution');
  const urls = ['https://www.geonet.org.nz/about', 'https://api.geonet.org.nz/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('geonet-quakes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('geonet-quakes license accepted/price');
  return lic as GeonetQuakesLicenseCheck;
}
