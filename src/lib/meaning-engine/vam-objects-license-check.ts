// V&A 藏品搜索许可/机构核查校验（CMD254·liudi-real-s3by-1225）
// 许可 checked-restricted：developers.vam.ac.uk 明示藏品信息经 API
// 再利用须遵条款（尤其第 9 节）；网站条款 9.1 仅许非商用个人/教育
// 用途，商用须联系 V&A Images；9.3 禁售/转供 API、缓存不超四周。
// 无一揽子商用再分发，commercialAll=false，商用停报掌舵人；
// 第 9 节无署名义务声明（最佳实践为告知 V&A 用途），
// attributionRequired=false。机构：Victoria and Albert Museum (V&A)，
// DCMS 非部委公共机构、豁免注册慈善机构（about-us 明示；
// info/terms-and-conditions 探针 404 如实未绕）。
export interface VamLicenseCheck { source: 'vam-objects'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateVamLicenseCheck(catalogSha256: string, lic: any): VamLicenseCheck {
  if (!lic || lic.source !== 'vam-objects' || lic.verdict !== 'checked-restricted') throw new Error('vam license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('vam license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('vam license commercial/attribution');
  if (!String(lic.license).includes('section 9')) throw new Error('vam license name');
  if (!String(lic.institution).includes('Victoria and Albert Museum')) throw new Error('vam institution');
  const urls = ['https://developers.vam.ac.uk/', 'https://www.vam.ac.uk/info/va-websites-terms-conditions', 'https://www.vam.ac.uk/info/about-us'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('vam license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('vam license accepted/price');
  return lic as VamLicenseCheck;
}
