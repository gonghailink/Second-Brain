// MET Norway 许可/机构核查校验（CMD254·liudi-real-s2ay-1225）
// 许可 checked：官方 api.met.no License 页明示除另有说明外全部
// 数据/产品按 NLOD 2.0 与 CC BY 4.0 International 许可，须署名
// MET Norway 为数据源。commercialAll=true 仅本源范围须署名，
// 不冒充已售卖/已验收；Terms 要求识别性 User-Agent，禁用
// Yr/NRK/MET 命名/logo 冒充官方。机构 The Norwegian
// Meteorological Institute (MET Norway)。
export interface MetnoLocationforecastLicenseCheck { source: 'metno-locationforecast'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMetnoLocationforecastLicenseCheck(catalogSha256: string, lic: any): MetnoLocationforecastLicenseCheck {
  if (!lic || lic.source !== 'metno-locationforecast' || lic.verdict !== 'checked') throw new Error('metno license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('metno license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('metno license commercial/attribution');
  if (!String(lic.license).includes('NLOD') || !String(lic.license).includes('Creative Commons 4.0 BY')) throw new Error('metno license name');
  if (!String(lic.institution).includes('Norwegian Meteorological Institute')) throw new Error('metno institution');
  const urls = ['https://api.met.no/doc/License', 'https://api.met.no/doc/TermsOfService', 'https://www.met.no/en/About-us'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('metno license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('metno license accepted/price');
  return lic as MetnoLocationforecastLicenseCheck;
}
