// RIPEstat 公告前缀许可/机构核查校验（CMD254·liudi-real-s1az-1225）
// 许可 checked-restricted：RIPE NCC Terms of Service Art 3.5
// 不得 re-package/download/compile/re-distribute/re-Use 数据
// 除非 Use 许可；Art 3.4 广告/直销未经书面许可严格禁止。
// 无一揽子商用再分发许可，commercialAll=false，涉商用停报
// 掌舵人。机构：RIPE NCC（RIPEstat 页标题 RIPE Network
// Coordination Centre）。
export interface RipestatLicenseCheck { source: 'ripestat-announced-prefixes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateRipestatLicenseCheck(catalogSha256: string, lic: any): RipestatLicenseCheck {
  if (!lic || lic.source !== 'ripestat-announced-prefixes' || lic.verdict !== 'checked-restricted') throw new Error('ripestat license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ripestat license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ripestat license commercial/attribution');
  if (!String(lic.license).includes('re-distribute')) throw new Error('ripestat license name');
  if (!String(lic.institution).includes('RIPE NCC')) throw new Error('ripestat institution');
  const pages = [
    { url: 'https://www.ripe.net/about-us/legal/terms-of-service/', httpStatus: 200 },
    { url: 'https://www.ripe.net/about-us/legal/copyright-statement/', httpStatus: 200 },
    { url: 'https://www.ripe.net/analyse/internet-measurements/ripestat/', httpStatus: 200 },
  ];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== pages[i].url || p.httpStatus !== pages[i].httpStatus || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ripestat license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ripestat license accepted/price');
  return lic as RipestatLicenseCheck;
}
