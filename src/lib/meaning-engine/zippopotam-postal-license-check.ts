// Zippopotam 邮编许可/机构核查校验（CMD254·liudi-real-s2i3-1225）
// 许可 checked-restricted：官网明示 API 依 Open Database License
// ODbL 1.0 提供、单个内容依 Database Contents License DbCL 1.0，
// 数据改编自 GeoNames；ODbL 为有条件相同方式共享+署名，
// 非无条件商用再分发。故 commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构：Zippopotam.us（新管理方 ekotechnology/Trea Hauet）。
export interface ZippopotamPostalLicenseCheck { source: 'zippopotam-postal'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateZippopotamPostalLicenseCheck(catalogSha256: string, lic: any): ZippopotamPostalLicenseCheck {
  if (!lic || lic.source !== 'zippopotam-postal' || lic.verdict !== 'checked-restricted') throw new Error('zippopotam-postal license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('zippopotam-postal license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('zippopotam-postal license commercial/attribution');
  if (!String(lic.license).includes('ODbL') || !String(lic.license).includes('DbCL') || !String(lic.license).includes('GeoNames') || !String(lic.license).includes('not unconditional')) throw new Error('zippopotam-postal license name');
  if (!String(lic.institution).includes('Zippopotam.us')) throw new Error('zippopotam-postal institution');
  const urls = ['https://zippopotam.us/', 'https://raw.githubusercontent.com/ekotechnology/Zippopotamus-Cloud/master/README.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('zippopotam-postal license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('zippopotam-postal license accepted/price');
  return lic as ZippopotamPostalLicenseCheck;
}
