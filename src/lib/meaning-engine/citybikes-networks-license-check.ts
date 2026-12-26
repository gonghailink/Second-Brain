// CityBikes 全球共享单车网络许可/机构核查校验（CMD254·liudi-real-s6e9-1225）
// 许可 checked-restricted：API 文档 Terms of Service 载 CityBikes
// 为 free service，唯一限制为使用 API 的项目须在 app/website
// 标明并链接项目页（用 PyBikes 亦须提及），故
// attributionRequired=true；文档自述 not exactly open data，
// 未给一揽子商用再分发声明，commercialAll=false，商用停报
// 掌舵人。机构：CityBikes project（Made in Barcelona，官方
// citybik.es / api.citybik.es，API 为 PyBikes display layer；
// citybik.es/about 探针 404 如实登记未绕）。
export interface CityBikesLicenseCheck { source: 'citybikes-networks'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCityBikesLicenseCheck(catalogSha256: string, lic: any): CityBikesLicenseCheck {
  if (!lic || lic.source !== 'citybikes-networks' || lic.verdict !== 'checked-restricted') throw new Error('citybikes-networks license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('citybikes-networks license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('citybikes-networks license commercial/attribution');
  if (!String(lic.license).includes('free service') || !String(lic.license).includes('linking the project page') || !String(lic.license).includes('not exactly open data') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('citybikes-networks license name');
  if (!String(lic.institution).includes('CityBikes project') || !String(lic.institution).includes('Barcelona') || !String(lic.institution).includes('PyBikes')) throw new Error('citybikes-networks institution');
  const urls = ['https://citybik.es/', 'https://api.citybik.es/v2/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('citybikes-networks license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('citybikes-networks license accepted/price');
  return lic as CityBikesLicenseCheck;
}
