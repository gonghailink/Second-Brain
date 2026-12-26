// Apple iTunes Search 许可核查校验（CMD254·liudi-real-s6an-1225）
// performance-partners.apple.com/search-api Legal：Promo Content 仅限推广
// 主体商店内容、须邻近 Download on iTunes/App Store 徽章、预览须署名
// provided courtesy of iTunes、仅流式不下载缓存、不得独立娱乐用途、
// 不得推广其它商品服务；无一般商用再分发许可明示，commercialAll=false
// 单列不冒充商用可，涉商用停报掌舵人。机构 Apple Inc.。
export interface ItunesSearchLicenseCheck { source: 'apple-itunes-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateItunesSearchLicenseCheck(catalogSha256: string, lic: any): ItunesSearchLicenseCheck {
  if (!lic || lic.source !== 'apple-itunes-search' || lic.verdict !== 'checked-restricted') throw new Error('itunes-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('itunes-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('itunes-search license commercial/attribution');
  if (!String(lic.license).includes('Promo Content') || !String(lic.license).includes('provided courtesy of iTunes')) throw new Error('itunes-search license name');
  if (!String(lic.institution).includes('Apple Inc.')) throw new Error('itunes-search institution');
  const urls = ['https://performance-partners.apple.com/search-api'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('itunes-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('itunes-search license accepted/price');
  return lic as ItunesSearchLicenseCheck;
}
