// Kraken 公开行情许可/机构核查校验（CMD254·liudi-real-s6j4-1225）
// 许可 checked-restricted：Kraken Terms of Service
// (global-terms) 明示 Our Content 不得使用（明示许可外）/
// 许可/再许可/出售/转售/转让/分发或以其他方式商业利用、
// 向第三方提供，他用须事先取得 Kraken 许可；API 文档未给
// 公开行情再利用许可。故 commercialAll=false、
// attributionRequired=false（条款未明示署名要求），
// 商用停报掌舵人。
// 机构：Kraken (Payward Interactive, Inc. 及关联 Payward 实体)。
export interface KrakenTickerLicenseCheck { source: 'kraken-ticker'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateKrakenTickerLicenseCheck(catalogSha256: string, lic: any): KrakenTickerLicenseCheck {
  if (!lic || lic.source !== 'kraken-ticker' || lic.verdict !== 'checked-restricted') throw new Error('kraken-ticker license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('kraken-ticker license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('kraken-ticker license commercial/attribution');
  if (!String(lic.license).includes('Our Content') || !String(lic.license).includes('commercially exploited') || !String(lic.license).includes('prior permission') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('kraken-ticker license name');
  if (!String(lic.institution).includes('Kraken') || !String(lic.institution).includes('Payward')) throw new Error('kraken-ticker institution');
  const urls = ['https://www.kraken.com/legal/global-terms', 'https://docs.kraken.com/api-reference/market-data/get-ticker-information'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('kraken-ticker license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('kraken-ticker license accepted/price');
  return lic as KrakenTickerLicenseCheck;
}
