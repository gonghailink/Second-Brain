// NYC 311 服务请求许可/机构核查校验（CMD254·liudi-real-s2k5-1225）
// 许可 checked-restricted：Socrata 数据集元数据未明示 license 字段，
// NYC Open Data 条款页 HTTP403 如实保留未绕过；未见无条件商用
// 再分发许可，commercialAll=false、attributionRequired=false
// （未见强制署名不垫数），商用停报掌舵人。
// 机构：NYC OpenData / Office of Technology and Innovation (OTI)。
export interface Nyc311LicenseCheck { source: 'nyc311-requests'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNyc311LicenseCheck(catalogSha256: string, lic: any): Nyc311LicenseCheck {
  if (!lic || lic.source !== 'nyc311-requests' || lic.verdict !== 'checked-restricted') throw new Error('nyc311 license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nyc311 license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('nyc311 license commercial/attribution');
  if (!String(lic.license).includes('unspecified') || !String(lic.license).includes('403') || !String(lic.license).includes('not unconditional')) throw new Error('nyc311 license name');
  if (!String(lic.institution).includes('NYC OpenData') || !String(lic.institution).includes('OTI')) throw new Error('nyc311 institution');
  const urls = ['https://data.cityofnewyork.us/api/views/erm2-nwe9', 'https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2020-to-Present/erm2-nwe9'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nyc311 license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nyc311 license accepted/price');
  return lic as Nyc311LicenseCheck;
}
