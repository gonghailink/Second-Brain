// ExchangeRate 汇率许可/机构核查校验（CMD254·liudi-real-s2k9-1225）
// 许可 checked-restricted：open access API 受 Terms 约束、须
// attribution 署名；商用货币换算可用但 redistribution 再分发
// 不允许，commercialAll=false、attributionRequired=true，
// 商用再分发停报掌舵人。
// 机构：ExchangeRate-API / AYR Tech (Pty) Ltd（南非）。
export interface ExchangerateLicenseCheck { source: 'exchangerate-rates'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateExchangerateLicenseCheck(catalogSha256: string, lic: any): ExchangerateLicenseCheck {
  if (!lic || lic.source !== 'exchangerate-rates' || lic.verdict !== 'checked-restricted') throw new Error('exchangerate license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('exchangerate license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('exchangerate license commercial/attribution');
  if (!String(lic.license).includes('attribution required') || !String(lic.license).includes('redistribution not allowed') || !String(lic.license).includes('not unconditional')) throw new Error('exchangerate license name');
  if (!String(lic.institution).includes('ExchangeRate-API') || !String(lic.institution).includes('AYR Tech')) throw new Error('exchangerate institution');
  const urls = ['https://www.exchangerate-api.com/terms', 'https://www.exchangerate-api.com/docs/free'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('exchangerate license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('exchangerate license accepted/price');
  return lic as ExchangerateLicenseCheck;
}
