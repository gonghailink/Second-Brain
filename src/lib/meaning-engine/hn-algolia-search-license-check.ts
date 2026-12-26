// HN 官方检索许可/机构核查校验（CMD254·liudi-real-s2d2-1225）
// 许可 checked-restricted：Y Combinator 法律条款限制商用——除非明示
// 授权，不得为商业目的展示/分发/许可/复制/出售/利用站点任何部分
// 或其访问；HN Search powered by Algolia 页未见一揽子商用再分发
// 声明。无无条件商用再分发，commercialAll=false，
// attributionRequired=false（无署名义务声明），商用停报掌舵人。
// 机构：Hacker News 由 Y Combinator 运营，检索由 Algolia 提供
// （hn.algolia.com/api + ycombinator.com/legal 核；
// news.ycombinator.com/legal 探针 404 如实登记未绕）。
export interface HnLicenseCheck { source: 'hn-algolia-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHnLicenseCheck(catalogSha256: string, lic: any): HnLicenseCheck {
  if (!lic || lic.source !== 'hn-algolia-search' || lic.verdict !== 'checked-restricted') throw new Error('hn license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hn license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('hn license commercial/attribution');
  if (!String(lic.license).includes('Y Combinator') || !String(lic.license).includes('commercial') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('hn license name');
  if (!String(lic.institution).includes('Hacker News') || !String(lic.institution).includes('Y Combinator') || !String(lic.institution).includes('Algolia')) throw new Error('hn institution');
  const urls = ['https://hn.algolia.com/api', 'https://www.ycombinator.com/legal/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hn license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hn license accepted/price');
  return lic as HnLicenseCheck;
}
