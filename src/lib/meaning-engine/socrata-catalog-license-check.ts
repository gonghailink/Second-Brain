// Socrata 目录发现许可/机构核查校验（CMD254·liudi-real-s2m6-1225）
// 许可 checked-restricted：dev.socrata.com 内容 Tyler Technologies
// 以 CC BY-NC-SA 3.0 授权（非商用）；Tyler Terms of Use 禁未经
// 许可商用 exploit/resell Services 内容；目录元数据权利归发布
// 域、逐数据集自有许可，无 blanket 商用再分发许可。
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构：Socrata（Tyler Technologies 旗下，Terms 运营方
// Tyler Technologies, Inc.）。
export interface SocrataLicenseCheck { source: 'socrata-catalog'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSocrataLicenseCheck(catalogSha256: string, lic: any): SocrataLicenseCheck {
  if (!lic || lic.source !== 'socrata-catalog' || lic.verdict !== 'checked-restricted') throw new Error('socrata license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('socrata license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('socrata license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('CC BY-NC-SA 3.0') || !String(lic.license).includes('each dataset')) throw new Error('socrata license name');
  if (!String(lic.institution).includes('Socrata') || !String(lic.institution).includes('Tyler Technologies')) throw new Error('socrata institution');
  const urls = ['https://dev.socrata.com/', 'https://www.tylertech.com/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('socrata license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('socrata license accepted/price');
  return lic as SocrataLicenseCheck;
}
