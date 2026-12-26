// 碳强度许可/机构核查校验（CMD254·liudi-real-s3ag-1225）
// 机构：carbonintensity.org.uk 明示 National Energy System Operator
// (NESO) in partnership with Environmental Defense Fund Europe,
// University of Oxford Department of Computer Science and WWF 开发。
// 许可 checked：官网 Terms of Use 明示 "Our API is licensed under
// the CC BY 4.0 license"，api 页 License: CC BY 4.0，terms 页
// NESO owns/licenses、currently free、rate limit、无误导替代/背书、
// logo 须事先书面批准。commercialAll=true 仅指本源许可，须署名。
export interface CarbonLicenseCheck { source: 'carbon-intensity-gb'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCarbonLicenseCheck(catalogSha256: string, lic: any): CarbonLicenseCheck {
  if (!lic || lic.source !== 'carbon-intensity-gb' || lic.verdict !== 'checked') throw new Error('carbon license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('carbon license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('carbon license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0')) throw new Error('carbon license name');
  if (!String(lic.institution).includes('National Energy System Operator (NESO)')) throw new Error('carbon institution');
  const urls = ['https://carbonintensity.org.uk/', 'https://api.carbonintensity.org.uk/', 'https://github.com/carbon-intensity/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('carbon license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('carbon license accepted/price');
  return lic as CarbonLicenseCheck;
}
