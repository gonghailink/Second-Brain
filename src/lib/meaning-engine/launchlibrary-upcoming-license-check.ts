// Launch Library 2 许可/机构核查校验（CMD254·liudi-real-s1m6-1225）
// 许可 checked-restricted：官方页明示「whole database is open
// to everyone, for free」、无钥匙 15 次/小时、Patreon 支持者
// 钥匙更高限额；但未给正式开放/商用再分发许可（无 CC 等
// blanket licence），commercialAll=false 商用停报掌舵人，
// attributionRequired=true 保守口径。机构：The Space Devs
// （nonprofit open data initiative，About 页明示）。
export interface LaunchLibraryLicenseCheck { source: 'launchlibrary-upcoming'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateLaunchLibraryLicenseCheck(catalogSha256: string, lic: any): LaunchLibraryLicenseCheck {
  if (!lic || lic.source !== 'launchlibrary-upcoming' || lic.verdict !== 'checked-restricted') throw new Error('launchlibrary license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('launchlibrary license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('launchlibrary license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('open to everyone') || !String(lic.license).includes('no blanket')) throw new Error('launchlibrary license name');
  if (!String(lic.institution).includes('The Space Devs') || !String(lic.institution).includes('nonprofit')) throw new Error('launchlibrary institution');
  const urls = ['https://thespacedevs.com/llapi', 'https://thespacedevs.com/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('launchlibrary license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('launchlibrary license accepted/price');
  return lic as LaunchLibraryLicenseCheck;
}
