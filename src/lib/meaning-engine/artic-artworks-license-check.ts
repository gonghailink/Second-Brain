// Art Institute of Chicago 藏品目录 许可/机构核查校验（CMD254·liudi-real-s2m81-1225）
// 许可 checked：API 响应 info.license_text 明示 description 字段
// CC BY 4.0、其余数据 CC0 1.0；样本 id/title/artist_title 属其余
// 数据 CC0，description/image 已排除。AIC 条款欢迎 CC0 数据任何
// 用途含商用无需额外许可，第三方权利仍用户自负，商标不入。
// commercialAll=true 仅限本源样本字段、attributionRequired=false，
// 非售卖非验收。机构 The Art Institute of Chicago (AIC)。
// 本席直抓 artic.edu 条款页 403 留痕不绕行，同页经浏览器抓取亲读。
export interface ArticArtworksLicenseCheck { source: 'artic-artworks'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; commercialNote: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; blockedPages: { url: string; httpStatus: number; note: string }[]; accepted: false; price: null; }
export function validateArticArtworksLicenseCheck(catalogSha256: string, lic: any): ArticArtworksLicenseCheck {
  if (!lic || lic.source !== 'artic-artworks' || lic.verdict !== 'checked') throw new Error('artic-artworks license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('artic-artworks license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('artic-artworks license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0') || !String(lic.license).includes('description') || !String(lic.commercialNote).includes('only for sampled') || !String(lic.commercialNote).includes('not sold')) throw new Error('artic-artworks license name');
  if (!String(lic.institution).includes('Art Institute of Chicago')) throw new Error('artic-artworks institution');
  const urls = ['https://api.artic.edu/api/v1/artworks?limit=3&fields=id,title,artist_title'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || p.bytes !== 1037 || p.sha256 !== catalogSha256)) throw new Error('artic-artworks license page evidence');
  if (!Array.isArray(lic.blockedPages) || lic.blockedPages.length !== 1 || lic.blockedPages[0].url !== 'https://www.artic.edu/terms' || lic.blockedPages[0].httpStatus !== 403) throw new Error('artic-artworks license blocked trace');
  if (lic.accepted !== false || lic.price !== null) throw new Error('artic-artworks license accepted/price');
  return lic as ArticArtworksLicenseCheck;
}
