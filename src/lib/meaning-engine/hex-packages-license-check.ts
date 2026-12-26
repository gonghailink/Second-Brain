// Hex.pm 包搜索许可/机构核查校验（CMD254·liudi-real-s3k10-1225）
// 许可 checked-restricted：Terms of Service 内容许可仅授予
// Hex/Six Colors，未给 API 元数据 blanket 再分发许可；逐包
// 自有许可（样本 Apache-2.0/MIT）。commercialAll=false 商用
// 再分发停报掌舵人，attributionRequired=true。机构 Hex.pm。
export interface HexLicenseCheck { source: 'hex-packages'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHexLicenseCheck(catalogSha256: string, lic: any): HexLicenseCheck {
  if (!lic || lic.source !== 'hex-packages' || lic.verdict !== 'checked-restricted') throw new Error('hex license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hex license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('hex license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('each package')) throw new Error('hex license name');
  if (!String(lic.institution).includes('Hex.pm') || !String(lic.institution).includes('Six Colors')) throw new Error('hex institution');
  const urls = ['https://hex.pm/policies/termsofservice', 'https://hex.pm/policies/copyright'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hex license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hex license accepted/price');
  return lic as HexLicenseCheck;
}
