// PLOS 官方检索许可/机构核查校验（CMD254·liudi-real-s2c8-1225）
// 许可 checked-restricted：PLOS 文章以 Creative Commons Attribution
// 4.0 International (CC BY) 为主、署名后可商用复用，但部分内容/
// 材料带 CC BY-NC/CC BY-SA/CC BY-ND 条款或逐篇其他许可，复用条件
// 逐篇适用；无无条件商用再分发，commercialAll=false，
// attributionRequired=true，商用停报掌舵人。机构：PLOS (Public
// Library of Science) 非营利开放获取出版方，api.plos.org 官方
// search API（许可页+API 首页核；plos.org/terms-of-use 探针 403
// 如实登记未绕）。
export interface PlosLicenseCheck { source: 'plos-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePlosLicenseCheck(catalogSha256: string, lic: any): PlosLicenseCheck {
  if (!lic || lic.source !== 'plos-search' || lic.verdict !== 'checked-restricted') throw new Error('plos-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('plos-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('plos-search license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Attribution 4.0') || !String(lic.license).includes('per article') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('plos-search license name');
  if (!String(lic.institution).includes('PLOS') || !String(lic.institution).includes('Public Library of Science')) throw new Error('plos-search institution');
  const urls = ['https://journals.plos.org/plosone/s/licenses-and-copyright', 'https://api.plos.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('plos-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('plos-search license accepted/price');
  return lic as PlosLicenseCheck;
}
