// Nominatim 许可/机构核查校验（CMD254·liudi-real-s1ar-1225）
// openstreetmap.org/copyright：OSM 数据以 ODbL 1.0 由 OpenStreetMap
// Foundation (OSMF) 释出，可复制/分发/传播/改编，须 credit
// OpenStreetMap 及贡献者，衍生数据库 share-alike。
// operations.osmfoundation.org Nominatim Usage Policy：最高 1 请求/秒、
// 须有效 User-Agent/Referer、须展示 attribution、禁 heavy use，
// 商用应用须知访问可能被撤回。commercialAll=false 不冒充无条件商用，
// attributionRequired=true，涉商用停报掌舵人。
// 机构：OpenStreetMap Foundation (OSMF) Nominatim 服务，数据 © 贡献者。
export interface NominatimLicenseCheck { source: 'nominatim'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNominatimLicenseCheck(catalogSha256: string, lic: any): NominatimLicenseCheck {
  if (!lic || lic.source !== 'nominatim' || lic.verdict !== 'checked-restricted') throw new Error('nominatim license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nominatim license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nominatim license commercial/attribution');
  if (!String(lic.license).includes('ODbL') || !String(lic.license).includes('share-alike') || !String(lic.license).includes('1 request/second')) throw new Error('nominatim license name');
  if (!String(lic.institution).includes('OpenStreetMap Foundation')) throw new Error('nominatim institution');
  const urls = ['https://www.openstreetmap.org/copyright', 'https://operations.osmfoundation.org/policies/nominatim/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nominatim license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nominatim license accepted/price');
  return lic as NominatimLicenseCheck;
}
