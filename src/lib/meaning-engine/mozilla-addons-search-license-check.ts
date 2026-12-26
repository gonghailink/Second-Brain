// Mozilla Add-ons 许可/机构核查校验（CMD254·liudi-real-s1f8-1225）
// 许可 checked-restricted：Mozilla Terms of Services 载不授予
// 条款未明示的知识产权、上传内容许可只给 Mozilla 本身；
// 每件扩展许可由开发者自定，未给扩展目录数据一揽子商用
// 再分发声明。故 commercialAll=false、
// attributionRequired=false（未见明示署名要求，不垫数），
// 商用停报掌舵人。机构：Mozilla Add-ons (AMO) operated by
// Mozilla Corporation。
export interface MozillaAddonsSearchLicenseCheck { source: 'mozilla-addons-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMozillaAddonsSearchLicenseCheck(catalogSha256: string, lic: any): MozillaAddonsSearchLicenseCheck {
  if (!lic || lic.source !== 'mozilla-addons-search' || lic.verdict !== 'checked-restricted') throw new Error('mozilla-addons-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('mozilla-addons-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('mozilla-addons-search license commercial/attribution');
  if (!String(lic.license).includes('no intellectual property rights granted') || !String(lic.license).includes('per-add-on licence') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('mozilla-addons-search license name');
  if (!String(lic.institution).includes('Mozilla Add-ons') || !String(lic.institution).includes('Mozilla Corporation')) throw new Error('mozilla-addons-search institution');
  const urls = ['https://www.mozilla.org/en-US/about/legal/terms/services/', 'https://extensionworkshop.com/documentation/publish/add-on-policies/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('mozilla-addons-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('mozilla-addons-search license accepted/price');
  return lic as MozillaAddonsSearchLicenseCheck;
}
