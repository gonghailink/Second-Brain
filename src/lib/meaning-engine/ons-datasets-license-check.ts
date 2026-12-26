// ONS 许可/机构核查校验（CMD254·liudi-real-s6d3-1225）
// 许可 checked-restricted：官方 terms 页明示多数内容 Crown copyright、
// Open Government Licence (OGL) 发布，部分内容豁免 OGL；developer 页
// 明示 All content is available under the Open Government Licence v3.0,
// except where otherwise stated。无一揽子商用再分发，commercialAll=false，
// attributionRequired=true（OGL 署名），商用停报掌舵人。
// 机构：Office for National Statistics (ONS)。
export interface OnsLicenseCheck { source: 'ons-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOnsLicenseCheck(catalogSha256: string, lic: any): OnsLicenseCheck {
  if (!lic || lic.source !== 'ons-datasets' || lic.verdict !== 'checked-restricted') throw new Error('ons license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ons license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ons license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Open Government Licence v3.0') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('ons license name');
  if (!String(lic.institution).includes('Office for National Statistics')) throw new Error('ons institution');
  const urls = ['https://www.ons.gov.uk/help/terms-conditions', 'https://developer.ons.gov.uk/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ons license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ons license accepted/price');
  return lic as OnsLicenseCheck;
}
