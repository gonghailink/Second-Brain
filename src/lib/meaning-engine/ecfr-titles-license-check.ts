// eCFR 许可/机构核查校验（CMD254·liudi-real-s2bw-1225）
// 许可 checked-restricted：官方 eCFR 首页与 OFR 页已抓，未见
// public-domain 或一揽子商用再分发声明，亦未见署名义务声明。
// commercialAll=false，attributionRequired=false，商用停报掌舵人。
// 机构：Office of the Federal Register (OFR)，属 National Archives
// and Records Administration；eCFR 首页载 OFR 代表联邦机构发布文件。
// 注：ecfr.gov/about-us 与 developers 文档页回 Request Access 页，
// 未绕过，改用首页+archives.gov OFR 页核。
export interface EcfrTitlesLicenseCheck { source: 'ecfr-titles'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEcfrTitlesLicenseCheck(catalogSha256: string, lic: any): EcfrTitlesLicenseCheck {
  if (!lic || lic.source !== 'ecfr-titles' || lic.verdict !== 'checked-restricted') throw new Error('ecfr-titles license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ecfr-titles license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('ecfr-titles license commercial/attribution');
  if (!String(lic.license).includes('no public-domain') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('ecfr-titles license name');
  if (!String(lic.institution).includes('Office of the Federal Register') || !String(lic.institution).includes('National Archives')) throw new Error('ecfr-titles institution');
  const urls = ['https://www.ecfr.gov/', 'https://www.archives.gov/federal-register/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ecfr-titles license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ecfr-titles license accepted/price');
  return lic as EcfrTitlesLicenseCheck;
}
