// EPA 许可/机构核查校验（CMD254·liudi-real-s6af-1225）
// 机构：Envirofacts Data Service API 页明示 "Envirofacts provides a single
// point of access to U.S. EPA environmental data contained in U.S. EPA
// databases"，且数据库清单含 Toxics Release Inventory (TRI)。
// 许可 checked-restricted：EPA Disclaimers 页 Copyright Status 明示 EPA
// 网站文件可 freely distributed and used for non-commercial, scientific
// and educational purposes；Commercial use ... may be protected under
// U.S. and Foreign Copyright Laws；geospatial data 默认 public domain
// (17 U.S.C. § 105) 仅指地理空间数据，不扩到 TRI 设施全集。
// 故 commercialAll=false 单列，涉商用停报掌舵人，不冒充可商用。
export interface EpaLicenseCheck { source: 'epa-tri'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEpaLicenseCheck(catalogSha256: string, lic: any): EpaLicenseCheck {
  if (!lic || lic.source !== 'epa-tri' || lic.verdict !== 'checked-restricted') throw new Error('epa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('epa license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('epa license commercial/attribution');
  if (!String(lic.license).includes('non-commercial')) throw new Error('epa license name');
  if (!String(lic.institution).includes('U.S. EPA')) throw new Error('epa institution');
  const urls = ['https://www.epa.gov/enviro/envirofacts-data-service-api', 'https://www.epa.gov/web-policies-and-procedures/epa-disclaimers'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('epa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('epa license accepted/price');
  return lic as EpaLicenseCheck;
}
