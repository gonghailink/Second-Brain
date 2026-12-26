// CatFact 许可/机构核查校验（CMD254·liudi-real-s1h6-1225）
// 许可 checked-restricted：官方 OpenAPI 文档（title Cat Fact
// API、An API for facts about cats）未载许可条款，主页与
// 文档均未给猫品种目录数据一揽子商用再分发声明，也未明示
// 署名要求。故 commercialAll=false、attributionRequired=
// false，商用停报掌舵人。机构：Cat Fact API (catfact.ninja)
// （官方文档 info.title 佐证）。
export interface CatFactBreedsLicenseCheck { source: 'catfact-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCatFactBreedsLicenseCheck(catalogSha256: string, lic: any): CatFactBreedsLicenseCheck {
  if (!lic || lic.source !== 'catfact-breeds' || lic.verdict !== 'checked-restricted') throw new Error('catfact-breeds license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('catfact-breeds license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('catfact-breeds license commercial/attribution');
  if (!String(lic.license).includes('Cat Fact API') || !String(lic.license).includes('no license terms') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('catfact-breeds license name');
  if (!String(lic.institution).includes('Cat Fact API')) throw new Error('catfact-breeds institution');
  const urls = ['https://catfact.ninja/', 'https://catfact.ninja/docs?api-docs.json'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('catfact-breeds license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('catfact-breeds license accepted/price');
  return lic as CatFactBreedsLicenseCheck;
}
