// NY Fed 参考利率许可/机构核查校验（CMD254·liudi-real-s2j6-1225）
// 许可 checked-restricted：NY Fed Terms of Use（Last Updated
// 6/9/2023）授予非独占许可，可为个人或商业目的使用/复制/
// 分发 Content，但附条件：复制分发须含版权声明与来源标识、
// 按规定形式署名（© [year] Federal Reserve Bank of New York
// …）、改动须标注、特定 Content 另有 Use Restrictions。
// 条件式许可非无条件，故 commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构：Federal Reserve Bank of New York（New York Fed）。
export interface NyfedRefRatesLicenseCheck { source: 'nyfed-ref-rates'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNyfedRefRatesLicenseCheck(catalogSha256: string, lic: any): NyfedRefRatesLicenseCheck {
  if (!lic || lic.source !== 'nyfed-ref-rates' || lic.verdict !== 'checked-restricted') throw new Error('nyfed-ref-rates license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nyfed-ref-rates license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nyfed-ref-rates license commercial/attribution');
  if (!String(lic.license).includes('Terms of Use') || !String(lic.license).includes('non-exclusive license') || !String(lic.license).includes('not unconditional')) throw new Error('nyfed-ref-rates license name');
  if (!String(lic.institution).includes('Federal Reserve Bank of New York')) throw new Error('nyfed-ref-rates institution');
  const urls = ['https://www.newyorkfed.org/privacy/termsofuse', 'https://markets.newyorkfed.org/static/docs/markets-api.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nyfed-ref-rates license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nyfed-ref-rates license accepted/price');
  return lic as NyfedRefRatesLicenseCheck;
}
