// Internet Archive 许可/机构核查校验（CMD254·liudi-real-s1bl-1225）
// 许可 checked：官方 Terms of Use（blog.archive.org 更新页载明现行文）
// 限定 Collections 使用为 noninfringing or fair use；Creative Commons
// 或其它许可仅在特定材料已声明时适用（声明者鲜为 Internet Archive）。
// 样本三条 licenseurl/rights 均空、无声明许可，故 commercialAll=false、
// attributionRequired=false（无许可条款附着），商用停报掌舵人，
// 不冒充已售卖/已验收。机构 Internet Archive，非营利研究图书馆、
// 1996 年创立（官方 blog About 页），archive.org 运营方。
// archive.org/about 与 /about/terms 返回 JS 空壳无正文、zendesk Rights
// 页 HTTP 403，均如实留痕未绕过，改用官方 blog 两页作证据。
export interface InternetArchiveLicenseCheck { source: 'internet-archive'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateInternetArchiveLicenseCheck(catalogSha256: string, lic: any): InternetArchiveLicenseCheck {
  if (!lic || lic.source !== 'internet-archive' || lic.verdict !== 'checked') throw new Error('internet-archive license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('internet-archive license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('internet-archive license commercial/attribution');
  if (!String(lic.license).includes('noninfringing or fair use')) throw new Error('internet-archive license name');
  if (!String(lic.institution).includes('Internet Archive, a non-profit research library')) throw new Error('internet-archive institution');
  const urls = ['https://blog.archive.org/about/', 'https://blog.archive.org/2014/12/30/update-to-terms-of-use/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('internet-archive license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('internet-archive license accepted/price');
  return lic as InternetArchiveLicenseCheck;
}
