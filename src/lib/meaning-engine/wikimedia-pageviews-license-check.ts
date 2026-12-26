// Wikimedia Pageviews 许可/机构核查校验（CMD254·liudi-real-s3ba-1225）
// 许可 checked：官方 dumps.wikimedia.org pageviews readme 明示
// "All Analytics datasets are available under the Creative Commons
// CC0 dedication"。commercialAll=true 仅指 pageviews 分析数据
// 本源范围（不含文章文本/媒体 CC BY-SA），attributionRequired=
// false（CC0 无署名义务），不冒充已售卖/已验收；API 访问仍受
// Wikimedia Terms of Use API Terms（User-Agent/Robot/礼仪）约束。
// 机构：Wikimedia Foundation, Inc. non-profit charitable
// organization（Terms of Use + about 页明示）。
export interface WikimediaPageviewsLicenseCheck { source: 'wikimedia-pageviews'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWikimediaPageviewsLicenseCheck(catalogSha256: string, lic: any): WikimediaPageviewsLicenseCheck {
  if (!lic || lic.source !== 'wikimedia-pageviews' || lic.verdict !== 'checked') throw new Error('wikimedia-pageviews license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('wikimedia-pageviews license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('wikimedia-pageviews license commercial/attribution');
  if (!String(lic.license).includes('CC0')) throw new Error('wikimedia-pageviews license name');
  if (!String(lic.institution).includes('Wikimedia Foundation')) throw new Error('wikimedia-pageviews institution');
  const urls = ['https://dumps.wikimedia.org/other/pageviews/readme.html', 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use', 'https://wikimediafoundation.org/about/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('wikimedia-pageviews license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('wikimedia-pageviews license accepted/price');
  return lic as WikimediaPageviewsLicenseCheck;
}
