// CelesTrak 许可/机构核查校验（CMD254·liudi-real-s3j1-1225）
// 许可 checked-restricted：CelesTrak 为 501(c)(3) 非营利，官网称
// 数据资源 freely available to all users / space community，GP 数据
// 源于美国政府 general perturbations 轨道数据；未见无条件商用
// 再分发许可声明，故 commercialAll=false、attributionRequired=false
//（未见强制署名条款，不垫数），商用停报掌舵人。
// 机构：CelesTrak（501(c)(3) non-profit，webmaster Dr. T.S. Kelso）。
export interface CelestrakStationsLicenseCheck { source: 'celestrak-stations'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCelestrakStationsLicenseCheck(catalogSha256: string, lic: any): CelestrakStationsLicenseCheck {
  if (!lic || lic.source !== 'celestrak-stations' || lic.verdict !== 'checked-restricted') throw new Error('celestrak-stations license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('celestrak-stations license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('celestrak-stations license commercial/attribution');
  if (!String(lic.license).includes('freely available') || !String(lic.license).includes('501(c)(3)') || !String(lic.license).includes('not unconditional')) throw new Error('celestrak-stations license name');
  if (!String(lic.institution).includes('CelesTrak') || !String(lic.institution).includes('501(c)(3)')) throw new Error('celestrak-stations institution');
  const urls = ['https://celestrak.org/', 'https://celestrak.org/NORAD/documentation/gp-data-formats.php'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('celestrak-stations license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('celestrak-stations license accepted/price');
  return lic as CelestrakStationsLicenseCheck;
}
