// CFPB 许可/机构核查校验（CMD254·liudi-real-s2bs-1225）
// 许可 checked-restricted：官方 legal notices 明示 CFPB 创建信息
// public domain、可 reproduce/publish/use、请考虑 appropriate
// citation；投诉记录含消费者/公司提交内容，无一揽子商用再分发
// 假设。commercialAll=false，attributionRequired=true，商用停报掌舵人。
// 机构：Consumer Financial Protection Bureau，美国政府官方网站。
export interface CfpbLicenseCheck { source: 'cfpb-complaints'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCfpbLicenseCheck(catalogSha256: string, lic: any): CfpbLicenseCheck {
  if (!lic || lic.source !== 'cfpb-complaints' || lic.verdict !== 'checked-restricted') throw new Error('cfpb license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cfpb license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('cfpb license commercial/attribution');
  if (!String(lic.license).includes('public domain') || !String(lic.license).includes('appropriate citation') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('cfpb license name');
  if (!String(lic.institution).includes('Consumer Financial Protection Bureau')) throw new Error('cfpb institution');
  const urls = ['https://www.consumerfinance.gov/privacy/website-privacy-policy/', 'https://www.consumerfinance.gov/about-us/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cfpb license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cfpb license accepted/price');
  return lic as CfpbLicenseCheck;
}
