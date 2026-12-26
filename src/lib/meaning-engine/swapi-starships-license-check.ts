// SWAPI 许可/机构核查校验（CMD254·liudi-real-s1g7-1225）
// 许可 checked-restricted：官方 about 载项目 open source carries
// a BSD licence、Star Wars 及相关名称 copyright Lucasfilm ltd、
// 数据 freely collected from open sources such as Wookieepedia，
// 未给星舰目录数据一揽子商用再分发声明。故 commercialAll=false
// （非无条件一揽子）、attributionRequired=true（BSD 版权声明
// 保留），商用停报掌舵人。机构：SWAPI created by Paul Hallett,
// maintained by Juriy Bura（about 佐证）。
export interface SwapiStarshipsLicenseCheck { source: 'swapi-starships'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSwapiStarshipsLicenseCheck(catalogSha256: string, lic: any): SwapiStarshipsLicenseCheck {
  if (!lic || lic.source !== 'swapi-starships' || lic.verdict !== 'checked-restricted') throw new Error('swapi-starships license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('swapi-starships license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('swapi-starships license commercial/attribution');
  if (!String(lic.license).includes('BSD licence') || !String(lic.license).includes('copyright Lucasfilm') || !String(lic.license).includes('Wookieepedia')) throw new Error('swapi-starships license name');
  if (!String(lic.institution).includes('Paul Hallett') || !String(lic.institution).includes('Juriy Bura')) throw new Error('swapi-starships institution');
  const urls = ['https://swapi.dev/about', 'https://swapi.dev/documentation'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('swapi-starships license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('swapi-starships license accepted/price');
  return lic as SwapiStarshipsLicenseCheck;
}
