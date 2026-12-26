// Coinbase 货币目录许可/机构核查校验（CMD254·liudi-real-s6k15-1225）
// 许可 checked-restricted：官方开发者文档未给货币目录元数据
// blanket 商用再分发许可；主站法律页 HTTP403 未绕、无许可授予
// 证据。commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 Coinbase（api.coinbase.com / docs.cdp.coinbase.com 官方）。
export interface CoinbaseLicenseCheck { source: 'coinbase-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCoinbaseLicenseCheck(catalogSha256: string, lic: any): CoinbaseLicenseCheck {
  if (!lic || lic.source !== 'coinbase-currencies' || lic.verdict !== 'checked-restricted') throw new Error('coinbase license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('coinbase license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('coinbase license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('403')) throw new Error('coinbase license name');
  if (!String(lic.institution).includes('Coinbase') || !String(lic.institution).includes('api.coinbase.com')) throw new Error('coinbase institution');
  const urls = ['https://docs.cdp.coinbase.com'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('coinbase license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('coinbase license accepted/price');
  return lic as CoinbaseLicenseCheck;
}
