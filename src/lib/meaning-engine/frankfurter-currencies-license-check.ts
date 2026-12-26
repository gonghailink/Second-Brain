// Frankfurter 货币清单许可/机构核查校验
// （CMD254·liudi-real-s6f8-1225）
// 许可 checked-restricted：官方站载 free, open-source exchange
// rate API、no API key required；官方仓 LICENSE 为 MIT
// License（Copyright Hakan Ensari，再分发软件须保留版权与
// 许可声明）；汇率数据来自 central banks and other official
// sources，未给数据一揽子商用再分发声明。故
// commercialAll=false、attributionRequired=true，商用停报
// 掌舵人。机构：Frankfurter 开源项目（Hakan Ensari）。
export interface FrankfurterCurrenciesLicenseCheck { source: 'frankfurter-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFrankfurterCurrenciesLicenseCheck(catalogSha256: string, lic: any): FrankfurterCurrenciesLicenseCheck {
  if (!lic || lic.source !== 'frankfurter-currencies' || lic.verdict !== 'checked-restricted') throw new Error('frankfurter-currencies license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('frankfurter-currencies license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('frankfurter-currencies license commercial/attribution');
  if (!String(lic.license).includes('MIT License') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('frankfurter-currencies license name');
  if (!String(lic.institution).includes('Frankfurter') || !String(lic.institution).includes('Hakan Ensari')) throw new Error('frankfurter-currencies institution');
  const urls = ['https://frankfurter.dev/', 'https://raw.githubusercontent.com/hakanensari/frankfurter/master/LICENSE'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('frankfurter-currencies license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('frankfurter-currencies license accepted/price');
  return lic as FrankfurterCurrenciesLicenseCheck;
}
