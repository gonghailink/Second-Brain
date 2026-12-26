// EA 洪水预警许可/机构核查校验（CMD254·liudi-real-s1av-1225）
// API 每响应 meta：publisher=Environment Agency，licence 指向
// nationalarchives Open Government Licence v3.0；官方 doc/reference
// 明示 Environment Agency Real Time flood-monitoring API + OGL v3.0。
// OGL v3.0 原文允许 exploit commercially and non-commercially，须署名。
// commercialAll=true 仅指本源许可、attributionRequired=true，
// 不冒充已售卖/已验收。机构 Environment Agency (UK)。
export interface EaFloodsLicenseCheck { source: 'ea-floods'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEaFloodsLicenseCheck(catalogSha256: string, lic: any): EaFloodsLicenseCheck {
  if (!lic || lic.source !== 'ea-floods' || lic.verdict !== 'checked') throw new Error('ea-floods license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ea-floods license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('ea-floods license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence v3.0') || !String(lic.license).includes('commercially')) throw new Error('ea-floods license name');
  if (!String(lic.institution).includes('Environment Agency')) throw new Error('ea-floods institution');
  const urls = ['https://environment.data.gov.uk/flood-monitoring/doc/reference', 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ea-floods license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ea-floods license accepted/price');
  return lic as EaFloodsLicenseCheck;
}
