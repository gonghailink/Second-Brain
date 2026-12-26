// HKO 香港天文台实时雨量许可/机构核查校验（CMD254·liudi-real-s3k30-1225）
// 许可 checked-restricted：DATA.GOV.HK 条款许商用/非商用免费使用、
// 条件是清楚标明来源并承认政府知识产权；但 HKO 网站通知明示商用
// 严格禁止、除非符合商用条件并取得 HKO 事先书面授权。何者管辖
// 本 API 数据集不明确，故不假设 blanket 商用：commercialAll=false
// 商用停报掌舵人，attributionRequired=true。
// 机构 Hong Kong Observatory (HKO)，HKSAR 政府，DATA.GOV.HK 开放
// 数据提供者（官方页实读）。
export interface HkoRainfallLicenseCheck { source: 'hko-rainfall'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHkoRainfallLicenseCheck(catalogSha256: string, lic: any): HkoRainfallLicenseCheck {
  if (!lic || lic.source !== 'hko-rainfall' || lic.verdict !== 'checked-restricted') throw new Error('hko-rainfall license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hko-rainfall license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('hko-rainfall license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('identify clearly the source') || !String(lic.license).includes('strictly prohibited') || !String(lic.license).includes('prior written authorisation') || !String(lic.license).includes('no blanket')) throw new Error('hko-rainfall license name');
  if (!String(lic.institution).includes('Hong Kong Observatory') || !String(lic.institution).includes('DATA.GOV.HK')) throw new Error('hko-rainfall institution');
  const urls = ['https://data.gov.hk/en/terms-and-conditions', 'https://www.hko.gov.hk/en/education/weather/data-and-technology/00740-Open-Data-of-Hong-Kong-Observatory.html', 'https://www.hko.gov.hk/en/readme/readme.htm'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hko-rainfall license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hko-rainfall license accepted/price');
  return lic as HkoRainfallLicenseCheck;
}
