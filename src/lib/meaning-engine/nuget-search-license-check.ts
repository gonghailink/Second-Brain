// NuGet 许可/机构核查校验（CMD254·liudi-real-s2f1-1225）
// 许可 checked-restricted：Microsoft Visual Studio
// Marketplace and NuGet.org Terms of Use 载不得 sell/license/
// redistribute Permitted Data 或 Offering，不得以之建 catalog/
// repository/mirror/feed；每件 offering 条款由发布者自定，
// Microsoft 不许可发布者知识产权，未给包目录数据一揽子商用
// 再分发声明。故 commercialAll=false、
// attributionRequired=false（未见明示署名要求，不垫数），
// 商用停报掌舵人。机构：NuGet.org operated by Microsoft。
export interface NugetSearchLicenseCheck { source: 'nuget-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNugetSearchLicenseCheck(catalogSha256: string, lic: any): NugetSearchLicenseCheck {
  if (!lic || lic.source !== 'nuget-search' || lic.verdict !== 'checked-restricted') throw new Error('nuget-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nuget-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('nuget-search license commercial/attribution');
  if (!String(lic.license).includes('no sell/license/redistribute') || !String(lic.license).includes('per-offering terms') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('nuget-search license name');
  if (!String(lic.institution).includes('NuGet.org') || !String(lic.institution).includes('Microsoft')) throw new Error('nuget-search institution');
  const urls = ['https://www.nuget.org/policies/Terms', 'https://www.nuget.org/policies/About'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nuget-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nuget-search license accepted/price');
  return lic as NugetSearchLicenseCheck;
}
