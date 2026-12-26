// Federal Register 许可核查校验（CMD254·liudi-real-s6w-1225）
// 1 CFR 2.6：任何人可无限制复制/再版 Federal Register 材料；
// govinfo 官方版 Reader Aids 同句交叉核。commercialAll=true 仅指本源许可，
// 官方 NARA/OFR 标志不使用，署名非强制。
export interface FederalRegisterLicenseCheck { source: 'federal-register-documents'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFederalRegisterLicenseCheck(catalogSha256: string, lic: any): FederalRegisterLicenseCheck {
  if (!lic || lic.source !== 'federal-register-documents' || lic.verdict !== 'checked') throw new Error('federalregister license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('federalregister license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('federalregister license commercial/attribution');
  if (!String(lic.license).includes('1 CFR 2.6')) throw new Error('federalregister license name');
  const urls = ['https://www.ecfr.gov/api/versioner/v1/full/2025-01-01/title-1.xml?part=2&section=2.6', 'https://www.govinfo.gov/content/pkg/FR-2026-12-23/html/FR-2026-12-23-ReaderAids.htm'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('federalregister license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('federalregister license accepted/price');
  return lic as FederalRegisterLicenseCheck;
}
