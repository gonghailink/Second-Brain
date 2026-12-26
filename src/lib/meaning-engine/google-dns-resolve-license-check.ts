// Google DNS 解析许可/机构核查校验（CMD254·liudi-real-s6k58-1225）
// 许可 checked-restricted：官方条款页（2020-06-24 修订）
// 明示 Google LLC（欧洲 Google Ireland Limited）为
// Google Public DNS 提供方、适用 Google 条款；DoH JSON
// 文档与隐私声明述免费公共解析与日志口径，但未给 DNS
// 应答数据 blanket 商用再分发许可；文档页 CC BY 4.0/
// 代码 Apache 2.0 不等于解析数据许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Google LLC。
export interface GoogleDnsResolveLicenseCheck { source: 'google-dns-resolve'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGoogleDnsResolveLicenseCheck(catalogSha256: string, lic: any): GoogleDnsResolveLicenseCheck {
  if (!lic || lic.source !== 'google-dns-resolve' || lic.verdict !== 'checked-restricted') throw new Error('google-dns-resolve license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('google-dns-resolve license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('google-dns-resolve license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('google-dns-resolve license name');
  if (!String(lic.institution).includes('Google LLC')) throw new Error('google-dns-resolve institution');
  const urls = ['https://developers.google.com/speed/public-dns/docs/doh/json', 'https://developers.google.com/speed/public-dns/privacy', 'https://developers.google.com/speed/public-dns/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('google-dns-resolve license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('google-dns-resolve license accepted/price');
  return lic as GoogleDnsResolveLicenseCheck;
}
