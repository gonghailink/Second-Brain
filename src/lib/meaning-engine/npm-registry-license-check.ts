// npm Registry 许可/机构核查校验（CMD254·liudi-real-s3as-1225）
// 许可 checked-restricted：npm Open Source Terms 明示 npm, Inc.
// 运营 npmjs.com 与 npm Public Registry（registry.npmjs.org），
// 对分享的 Packages（Your Content）无所有权、无注册表数据一揽子
// 商用再分发许可；样本三包 latest 清单各 MIT（须保留声明）。
// commercialAll=false、attributionRequired=true，涉商用停报掌舵人。
// 机构：npm, Inc. 运营注册表，包属各 owner/维护者，不垫主体。
export interface NpmLicenseCheck { source: 'npm-registry'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNpmLicenseCheck(catalogSha256: string, lic: any): NpmLicenseCheck {
  if (!lic || lic.source !== 'npm-registry' || lic.verdict !== 'checked-restricted') throw new Error('npm license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('npm license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('npm license commercial/attribution');
  if (!String(lic.license).includes('npm Open Source Terms') || !String(lic.license).includes('MIT')) throw new Error('npm license name');
  if (!String(lic.institution).includes('npm, Inc.')) throw new Error('npm institution');
  const urls = ['https://docs.npmjs.com/policies/open-source-terms/', 'https://docs.npmjs.com/policies/terms/', 'https://docs.npmjs.com/about-npm/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('npm license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('npm license accepted/price');
  return lic as NpmLicenseCheck;
}
