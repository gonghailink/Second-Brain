// ECB 欧元区 HICP 通胀许可/机构核查校验（CMD254·liudi-real-s6k42-1225）
// 许可 checked-restricted：官方 Disclaimer & Copyright 页明示全站
// 内容版权归 European Central Bank, Frankfurt am Main, Germany，
// 直接取得的信息可免费使用，条件为准确呈现且必须引 ECB 为源；
// 信息并入售卖文件时须在买家付款前及每次访问时告知可经官网免费
// 取得，修改须明示。售卖告知条件未清，不假设 blanket 商用再分发：
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 European Central Bank (ECB)（官方页实读）。
export interface EcbIcpHicpLicenseCheck { source: 'ecb-icp-hicp'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEcbIcpHicpLicenseCheck(catalogSha256: string, lic: any): EcbIcpHicpLicenseCheck {
  if (!lic || lic.source !== 'ecb-icp-hicp' || lic.verdict !== 'checked-restricted') throw new Error('ecb-icp-hicp license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ecb-icp-hicp license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ecb-icp-hicp license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('free use') || !String(lic.license).includes('ECB must be cited as the source') || !String(lic.license).includes('obtained free of charge')) throw new Error('ecb-icp-hicp license name');
  if (!String(lic.institution).includes('European Central Bank') || !String(lic.institution).includes('Frankfurt am Main')) throw new Error('ecb-icp-hicp institution');
  const urls = ['https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html', 'https://data.ecb.europa.eu/', 'https://www.ecb.europa.eu/stats/html/index.en.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ecb-icp-hicp license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ecb-icp-hicp license accepted/price');
  return lic as EcbIcpHicpLicenseCheck;
}
