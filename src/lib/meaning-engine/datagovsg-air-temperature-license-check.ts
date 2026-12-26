// data.gov.sg 新加坡气温许可/机构核查校验（CMD254·liudi-real-s1m35-1225）
// 许可 checked-restricted：官方 Singapore Open Data Licence
// version 1.0 页明示数据集可商用或非商用使用，条件为显著
// 署名通知并链接许可；本实时气温 feed 的逐件许可指派未在
// API 本身读得，不假设 blanket 商用再分发：
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 data.gov.sg 新加坡政府开放数据门户（官方页实读）。
export interface DatagovsgAirTemperatureLicenseCheck { source: 'datagovsg-air-temperature'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDatagovsgAirTemperatureLicenseCheck(catalogSha256: string, lic: any): DatagovsgAirTemperatureLicenseCheck {
  if (!lic || lic.source !== 'datagovsg-air-temperature' || lic.verdict !== 'checked-restricted') throw new Error('datagovsg-air-temperature license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('datagovsg-air-temperature license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('datagovsg-air-temperature license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Singapore Open Data Licence version 1.0') || !String(lic.license).includes('commercially or non-commercially') || !String(lic.license).includes('attribution')) throw new Error('datagovsg-air-temperature license name');
  if (!String(lic.institution).includes('data.gov.sg') || !String(lic.institution).includes('Singapore government')) throw new Error('datagovsg-air-temperature institution');
  const urls = ['https://data.gov.sg/open-data-licence', 'https://data.gov.sg/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('datagovsg-air-temperature license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('datagovsg-air-temperature license accepted/price');
  return lic as DatagovsgAirTemperatureLicenseCheck;
}
