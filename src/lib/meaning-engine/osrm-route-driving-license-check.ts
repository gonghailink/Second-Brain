// OSRM 驾车路由许可/机构核查校验（CMD254·liudi-real-s2m46-1225）
// 许可 checked-restricted：软件 LICENSE.TXT 为 BSD 式
// 再分发（保留版权声明，Project OSRM contributors）；
// 底层 OpenStreetMap 数据 ODbL（OpenStreetMap Foundation，
// 署名+相同方式共享）；官网明示灵活导入 OSM 数据，
// 但未明示演示路由服务输出 blanket 商用再分发许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Project OSRM。
export interface OsrmRouteDrivingLicenseCheck { source: 'osrm-route-driving'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOsrmRouteDrivingLicenseCheck(catalogSha256: string, lic: any): OsrmRouteDrivingLicenseCheck {
  if (!lic || lic.source !== 'osrm-route-driving' || lic.verdict !== 'checked-restricted') throw new Error('osrm-route-driving license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('osrm-route-driving license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('osrm-route-driving license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('ODbL') || !String(lic.license).includes('no blanket')) throw new Error('osrm-route-driving license name');
  if (!String(lic.institution).includes('Project OSRM')) throw new Error('osrm-route-driving institution');
  const urls = ['https://project-osrm.org/', 'https://raw.githubusercontent.com/Project-OSRM/osrm-backend/master/LICENSE.TXT', 'https://www.openstreetmap.org/copyright'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('osrm-route-driving license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('osrm-route-driving license accepted/price');
  return lic as OsrmRouteDrivingLicenseCheck;
}
