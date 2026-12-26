// TheMealDB 许可/机构核查校验（CMD254·liudi-real-s2f5-1225）
// 许可 checked-restricted：官方 Terms（TheDataDB Ltd）载免费
// API 仅供开发项目、发布 app 至 appstore 须为付费订阅者、
// 不得转售 API（specific permission 除外）；付费使用须提及
// 数据来源、版权链接回官网。故 commercialAll=false（非无
// 条件一揽子）、attributionRequired=true，商用/付费停报
// 掌舵人。机构：TheMealDB by TheDataDB Ltd（Terms 佐证）。
export interface TheMealDbSearchLicenseCheck { source: 'themealdb-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateTheMealDbSearchLicenseCheck(catalogSha256: string, lic: any): TheMealDbSearchLicenseCheck {
  if (!lic || lic.source !== 'themealdb-search' || lic.verdict !== 'checked-restricted') throw new Error('themealdb-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('themealdb-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('themealdb-search license commercial/attribution');
  if (!String(lic.license).includes('paid subscriber') || !String(lic.license).includes('cannot resell') || !String(lic.license).includes('mention us as the source')) throw new Error('themealdb-search license name');
  if (!String(lic.institution).includes('TheMealDB') || !String(lic.institution).includes('TheDataDB Ltd')) throw new Error('themealdb-search institution');
  const urls = ['https://www.themealdb.com/api.php', 'https://www.themealdb.com/terms_of_use.php'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('themealdb-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('themealdb-search license accepted/price');
  return lic as TheMealDbSearchLicenseCheck;
}
