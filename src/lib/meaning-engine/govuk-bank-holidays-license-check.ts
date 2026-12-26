// GOV.UK 银行假日许可/机构核查校验（CMD254·liudi-real-s6ar-1225）
// 机构：GOV.UK 条款页明示 "GOV.UK is managed by the Government
// Digital Service (GDS) on behalf of the Crown. GDS is part of the
// Department for Science, Innovation and Technology (DSIT)"。
// 许可 checked：条款页明示 most content Crown copyright published
// under the Open Government Licence (OGL)；假日页脚明示 "All
// content is available under the Open Government Licence v3.0,
// except where otherwise stated © Crown copyright"；OGL v3.0 允许
// exploit commercially and non-commercially，须署名。
// commercialAll=true 仅指本源许可，不冒充已售卖/已验收。
export interface GovukBankHolidaysLicenseCheck { source: 'govuk-bank-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGovukBankHolidaysLicenseCheck(catalogSha256: string, lic: any): GovukBankHolidaysLicenseCheck {
  if (!lic || lic.source !== 'govuk-bank-holidays' || lic.verdict !== 'checked') throw new Error('govuk-bank-holidays license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('govuk-bank-holidays license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('govuk-bank-holidays license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence v3.0')) throw new Error('govuk-bank-holidays license name');
  if (!String(lic.institution).includes('Government Digital Service')) throw new Error('govuk-bank-holidays institution');
  const urls = ['https://www.gov.uk/bank-holidays', 'https://www.gov.uk/help/terms-conditions', 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('govuk-bank-holidays license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('govuk-bank-holidays license accepted/price');
  return lic as GovukBankHolidaysLicenseCheck;
}
