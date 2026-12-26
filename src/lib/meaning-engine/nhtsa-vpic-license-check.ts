// NHTSA vPIC 许可/机构核查校验（CMD254·liudi-real-s2ae-1225）
// 机构：vpic.nhtsa.dot.gov 明示 National Highway Traffic Safety
// Administration (NHTSA) Product Information Catalog and Vehicle
// Listing (vPIC)，数据集由制造商 565 submittals 填充，API 有
// automated traffic rate control，standalone databases 可下载。
// 许可 checked-pending：所查官方页无明示 public-domain/商用
// 再分发条款，data.gov 目录 404、nhtsa.gov privacy 403 留痕
// 不作依据；commercialAll=false，涉商用停报掌舵人，不假设。
export interface NhtsaLicenseCheck { source: 'nhtsa-vpic'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-pending'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNhtsaLicenseCheck(catalogSha256: string, lic: any): NhtsaLicenseCheck {
  if (!lic || lic.source !== 'nhtsa-vpic' || lic.verdict !== 'checked-pending') throw new Error('nhtsa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nhtsa license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nhtsa license commercial/attribution');
  if (!String(lic.license).includes('checked-pending') || !String(lic.license).includes('commercialAll=false')) throw new Error('nhtsa license pending honesty');
  if (!String(lic.institution).includes('National Highway Traffic Safety Administration (NHTSA)')) throw new Error('nhtsa institution');
  const urls = ['https://vpic.nhtsa.dot.gov/api/', 'https://vpic.nhtsa.dot.gov/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nhtsa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nhtsa license accepted/price');
  return lic as NhtsaLicenseCheck;
}
