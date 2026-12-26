// NSF 科研资助目录许可/机构核查校验（CMD254·liudi-real-s6k27-1225）
// 许可 checked-restricted：官方 digital 政策明示多数网页文本为
// 美国政府雇员公务作品、不受版权或已置公有领域，可自由复制、
// 可酌情标注 Courtesy: U.S. National Science Foundation；
// 版权文本会特别标明，外部制作材料仅经许可使用。本样本含
// 受资助方提供的资助标题，官方未给资助元数据 blanket 再分发
// 许可，故不假设 blanket 商用：commercialAll=false 商用停报
// 掌舵人，attributionRequired=true。
// 机构 U.S. National Science Foundation (NSF)，独立联邦机构
// （官方 About 页实读）。
export interface NsfAwardsLicenseCheck { source: 'nsf-awards'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNsfAwardsLicenseCheck(catalogSha256: string, lic: any): NsfAwardsLicenseCheck {
  if (!lic || lic.source !== 'nsf-awards' || lic.verdict !== 'checked-restricted') throw new Error('nsf-awards license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nsf-awards license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nsf-awards license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('public domain') || !String(lic.license).includes('awardee-supplied') || !String(lic.license).includes('no blanket')) throw new Error('nsf-awards license name');
  if (!String(lic.institution).includes('National Science Foundation') || !String(lic.institution).includes('independent federal agency')) throw new Error('nsf-awards institution');
  const urls = ['https://www.nsf.gov/policies/digital', 'https://www.nsf.gov/about/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nsf-awards license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nsf-awards license accepted/price');
  return lic as NsfAwardsLicenseCheck;
}
