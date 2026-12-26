// Open Food Facts 许可核查校验（CMD254·liudi-real-s1aj-1225）
// terms-of-use/data 官方页：数据库 ODbL、单条内容 DbCL、图片 CC BY-SA；
// 自由许可含商用但须署名+衍生相同方式共享(share-alike/keep-open)，
// commercialAll=false 单列不冒充无条件商用，涉商用停报掌舵人。
// 机构：non-profit Open Food Facts (French Loi 1901 Association)。
export interface OpenFoodFactsLicenseCheck { source: 'open-food-facts'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenFoodFactsLicenseCheck(catalogSha256: string, lic: any): OpenFoodFactsLicenseCheck {
  if (!lic || lic.source !== 'open-food-facts' || lic.verdict !== 'checked-restricted') throw new Error('open-food-facts license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('open-food-facts license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('open-food-facts license commercial/attribution');
  if (!String(lic.license).includes('ODbL') || !String(lic.license).includes('DbCL')) throw new Error('open-food-facts license name');
  if (!String(lic.institution).includes('Open Food Facts') || !String(lic.institution).includes('non-profit')) throw new Error('open-food-facts institution');
  const urls = ['https://world.openfoodfacts.org/terms-of-use', 'https://world.openfoodfacts.org/data'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('open-food-facts license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('open-food-facts license accepted/price');
  return lic as OpenFoodFactsLicenseCheck;
}
