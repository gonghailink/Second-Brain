// USAspending 许可/机构核查（CMD254·liudi-real-s2aa-1225）：官方 API 文档页
// 与财政部 Fiscal Service about 页真抓——机构归属有据（Fiscal Service 列
// USASpending.gov 为 partner site 并报其用户数）；许可无明示条款（无
// public domain/商用再分发声明），checked-pending，commercialAll=false
// 不假设，涉商用停报掌舵人。
export interface UsaspendingLicenseCheck { source: 'usaspending'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-pending'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUsaspendingLicenseCheck(catalogSha256: string, lic: any): UsaspendingLicenseCheck {
  if (!lic || lic.source !== 'usaspending' || lic.verdict !== 'checked-pending') throw new Error('usaspending license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('usaspending license catalog sha mismatch');
  if (lic.commercialAll !== false) throw new Error('usaspending license commercial not assumed');
  if (!String(lic.license).includes('no-explicit-terms')) throw new Error('usaspending license name');
  if (!String(lic.institution).includes('Bureau of the Fiscal Service')) throw new Error('usaspending institution');
  const urls = ['https://api.usaspending.gov/docs/endpoints', 'https://fiscal.treasury.gov/about-us/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('usaspending license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('usaspending license accepted/price');
  return lic as UsaspendingLicenseCheck;
}
