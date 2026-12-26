// Nager.Date 公共假日许可/机构核查校验（CMD254·liudi-real-s1k1-1225）
// 许可 checked-restricted：Web API 可用于 private or non-profit projects，
// commercial purposes require active sponsorship，
// 不许用假日信息 publish/operate own holiday portal；
// 软件 MIT（Copyright nager.at）与数据/API 条款分开。
// commercialAll=false、attributionRequired=false（条款未见强制署名，不垫数），
// 商用停报掌舵人。机构：Nager.Date / Nager.Holidays (nager.at)。
export interface NagerHolidaysLicenseCheck { source: 'nager-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNagerHolidaysLicenseCheck(catalogSha256: string, lic: any): NagerHolidaysLicenseCheck {
  if (!lic || lic.source !== 'nager-holidays' || lic.verdict !== 'checked-restricted') throw new Error('nager-holidays license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nager-holidays license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('nager-holidays license commercial/attribution');
  if (!String(lic.license).includes('private or non-profit') || !String(lic.license).includes('active sponsorship') || !String(lic.license).includes('not unconditional')) throw new Error('nager-holidays license name');
  if (!String(lic.institution).includes('Nager') || !String(lic.institution).includes('nager.at')) throw new Error('nager-holidays institution');
  const urls = ['https://nagerholidays.com/legal/termsofservice', 'https://raw.githubusercontent.com/nager/Nager.Date/main/LICENSE'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nager-holidays license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nager-holidays license accepted/price');
  return lic as NagerHolidaysLicenseCheck;
}
