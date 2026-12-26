// Coinpaprika 币目录 许可/机构核查校验（CMD254·liudi-real-s6k74-1225）
// 许可 checked-restricted：API Terms of Use 授有限、
// 非独占、不可转让、可撤销许可，Free 档免版税、
// 其他档收费；商用仅限非 Free 付费档（本席无
// 订阅/钥匙）；禁超许可目的复制/改作/再分发
// API/Data/Services；须显著署名 Powered by
// Coinparika[sic]；无 blanket 商用数据再分发许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 CoinPaprika sp. z o.o.，
// 波兰波兹南，API 作者与许可方。
export interface CoinpaprikaCoinsLicenseCheck { source: 'coinpaprika-coins'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCoinpaprikaCoinsLicenseCheck(catalogSha256: string, lic: any): CoinpaprikaCoinsLicenseCheck {
  if (!lic || lic.source !== 'coinpaprika-coins' || lic.verdict !== 'checked-restricted') throw new Error('coinpaprika-coins license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('coinpaprika-coins license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('coinpaprika-coins license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('commercial use eligible only in Plans other than Free') || !String(lic.license).includes('no blanket')) throw new Error('coinpaprika-coins license name');
  if (!String(lic.institution).includes('CoinPaprika sp. z o.o.') || !String(lic.institution).includes('Poznan')) throw new Error('coinpaprika-coins institution');
  const urls = ['https://coinpaprika.com/terms-api', 'https://coinpaprika.com/terms', 'https://api.coinpaprika.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('coinpaprika-coins license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('coinpaprika-coins license accepted/price');
  return lic as CoinpaprikaCoinsLicenseCheck;
}
