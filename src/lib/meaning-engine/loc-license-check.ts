// LOC 许可核查校验（CMD254·liudi-real-s2w-1225）
// 官方 loc.gov/legal：馆藏权利一般不在 LOC，逐件自判版权/公有领域，
// 超 fair use 再制须权利人书面许可。commercialAll=false 单列，涉商用停报掌舵人。
export interface LocLicenseCheck { source: 'loc-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateLocLicenseCheck(catalogSha256: string, lic: any): LocLicenseCheck {
  if (!lic || lic.source !== 'loc-search' || lic.verdict !== 'checked-restricted') throw new Error('loc license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('loc license catalog sha mismatch');
  if (lic.commercialAll !== false) throw new Error('loc license commercialAll must be false');
  if (!String(lic.license).includes('checked-restricted')) throw new Error('loc license name');
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages[0].url !== 'https://www.loc.gov/legal/' || lic.pages[0].httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(lic.pages[0].sha256)) throw new Error('loc license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('loc license accepted/price');
  return lic as LocLicenseCheck;
}
