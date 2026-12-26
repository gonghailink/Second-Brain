// TheCocktailDB 许可/机构核查校验（CMD254·liudi-real-s3h3-1225）
// 许可 checked-restricted：官方 api.php 原文——测试钥匙仅供
// 开发或教育用途，公开上架 appstore 的生产钥匙须付费开通
// Premium API（涉付费停报掌舵人，不开通）；基础层免费。
// 官方 AGENTS.md 要求发布/展示时署名 TheCocktailDB 为数据
// 与图片来源、不得转售 API。故 commercialAll=false、
// attributionRequired=true。机构：TheCocktailDB
// （thecocktaildb.com，开放众包鸡尾酒数据库，官方主页佐证）。
export interface TheCocktailDbSearchLicenseCheck { source: 'thecocktaildb-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateTheCocktailDbSearchLicenseCheck(catalogSha256: string, lic: any): TheCocktailDbSearchLicenseCheck {
  if (!lic || lic.source !== 'thecocktaildb-search' || lic.verdict !== 'checked-restricted') throw new Error('thecocktaildb-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('thecocktaildb-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('thecocktaildb-search license commercial/attribution');
  if (!String(lic.license).includes('development or educational use') || !String(lic.license).includes('paid Premium API') || !String(lic.license).includes('do not resell') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('thecocktaildb-search license name');
  if (!String(lic.institution).includes('TheCocktailDB')) throw new Error('thecocktaildb-search institution');
  const urls = ['https://www.thecocktaildb.com/api.php', 'https://www.thecocktaildb.com/', 'https://www.thecocktaildb.com/AGENTS.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('thecocktaildb-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('thecocktaildb-search license accepted/price');
  return lic as TheCocktailDbSearchLicenseCheck;
}
