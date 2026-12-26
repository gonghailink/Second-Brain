// Eurostat 许可核查校验（CMD254·liudi-real-s6s-1225）
// 官方 copyright-notice：统计数据商用/非商用复用授权、须署名；EU 内容 CC BY 4.0。
// commercialAll=true 仅指本源许可且须署名，不冒充已售卖/已验收。
export interface EurostatLicenseCheck { source: 'eurostat-demo-pjan'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEurostatLicenseCheck(catalogSha256: string, lic: any): EurostatLicenseCheck {
  if (!lic || lic.source !== 'eurostat-demo-pjan' || lic.verdict !== 'checked') throw new Error('eurostat license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('eurostat license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('eurostat license commercial/attribution');
  if (!String(lic.license).includes('CC-BY-4.0')) throw new Error('eurostat license name');
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages[0].url !== 'https://ec.europa.eu/eurostat/help/copyright-notice' || lic.pages[0].httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(lic.pages[0].sha256)) throw new Error('eurostat license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('eurostat license accepted/price');
  return lic as EurostatLicenseCheck;
}
