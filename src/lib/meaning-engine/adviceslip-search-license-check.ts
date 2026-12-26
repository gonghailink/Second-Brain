// AdviceSlip 许可/机构核查校验（CMD254·liudi-real-s6h6-1225）
// 许可 checked-restricted：官方 API 页载 The Advice Slip JSON
// API is provided for free，页脚 AdviceSlip.com © Tom Kiss
// 2013-2026，未给建议短句数据一揽子商用再分发声明，也未
// 明示署名要求。故 commercialAll=false、attributionRequired=
// false，商用停报掌舵人。机构：AdviceSlip by Tom Kiss
// （主页 Made by Tom Kiss、author meta 佐证）。
export interface AdviceSlipSearchLicenseCheck { source: 'adviceslip-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateAdviceSlipSearchLicenseCheck(catalogSha256: string, lic: any): AdviceSlipSearchLicenseCheck {
  if (!lic || lic.source !== 'adviceslip-search' || lic.verdict !== 'checked-restricted') throw new Error('adviceslip-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('adviceslip-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('adviceslip-search license commercial/attribution');
  if (!String(lic.license).includes('provided for free') || !String(lic.license).includes('copyright Tom Kiss') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('adviceslip-search license name');
  if (!String(lic.institution).includes('Tom Kiss')) throw new Error('adviceslip-search institution');
  const urls = ['https://api.adviceslip.com/', 'https://adviceslip.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('adviceslip-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('adviceslip-search license accepted/price');
  return lic as AdviceSlipSearchLicenseCheck;
}
