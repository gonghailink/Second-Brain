// Codeforces Contests 许可/机构核查校验（CMD254·liudi-real-s6i5-1225）
// 许可 checked-restricted：官方 Terms（codeforces.com/terms）
// 明示协议方 CODEFORCES GLOBAL - FZCO（UAE），Restrictions
// 明文禁止 selling/sublicensing/otherwise commercializing
// any Website material；无一揽子商用再分发声明，版权
// 2010-2026 Mike Mirzayanov。故 commercialAll=false、
// attributionRequired=false（条款未明示署名要求），商用停报掌舵人。
export interface CodeforcesContestsLicenseCheck { source: 'codeforces-contests'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCodeforcesContestsLicenseCheck(catalogSha256: string, lic: any): CodeforcesContestsLicenseCheck {
  if (!lic || lic.source !== 'codeforces-contests' || lic.verdict !== 'checked-restricted') throw new Error('codeforces-contests license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('codeforces-contests license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('codeforces-contests license commercial/attribution');
  if (!String(lic.license).includes('CODEFORCES GLOBAL - FZCO') || !String(lic.license).includes('commercializing any Website material') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('codeforces-contests license name');
  if (!String(lic.institution).includes('CODEFORCES GLOBAL - FZCO')) throw new Error('codeforces-contests institution');
  const urls = ['https://codeforces.com/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('codeforces-contests license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('codeforces-contests license accepted/price');
  return lic as CodeforcesContestsLicenseCheck;
}
