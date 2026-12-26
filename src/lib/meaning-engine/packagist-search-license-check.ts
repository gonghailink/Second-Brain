// Packagist 包搜索许可/机构核查校验（CMD254·liudi-real-s6e1-1225）
// 许可 checked-restricted：about/apidoc 页未见注册表数据一揽子商用
// 再分发声明，包许可逐包（composer.json license 字段，如 MIT 例），
// API 最佳实践须 User-Agent 带联系方式、并发上限 10；
// commercialAll=false，attributionRequired=false（无署名义务声明），
// 商用停报掌舵人。机构：Packagist.org 为 Composer 默认包仓库
// （官方 about 页核，托管维护由 Private Packagist 收益支持，
// 页上未具名运营公司不垫数；/terms 探针 404 如实登记未绕）。
export interface PackagistSearchLicenseCheck { source: 'packagist-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePackagistSearchLicenseCheck(catalogSha256: string, lic: any): PackagistSearchLicenseCheck {
  if (!lic || lic.source !== 'packagist-search' || lic.verdict !== 'checked-restricted') throw new Error('packagist-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('packagist-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('packagist-search license commercial/attribution');
  if (!String(lic.license).includes('per package') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('packagist-search license name');
  if (!String(lic.institution).includes('Packagist.org') || !String(lic.institution).includes('default Composer package repository')) throw new Error('packagist-search institution');
  const urls = ['https://packagist.org/about', 'https://packagist.org/apidoc'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('packagist-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('packagist-search license accepted/price');
  return lic as PackagistSearchLicenseCheck;
}
