// Hipolabs Universities 许可/机构核查校验（CMD254·liudi-real-s1i1-1225）
// 许可 checked-restricted：数据出自 Hipo/university-domains-list，
// README 明示 sponsored by Hipo and free、大项目请自建服务器；
// 仓库 LICENSE.txt 为 MIT License Copyright (c) 2014-2025 Hipo，
// 须保留版权声明；托管 API 服务无一揽子商用再分发声明不假设。
// 故 commercialAll=false、attributionRequired=true，商用停报掌舵人。
// 机构：Hipo (hipolabs.com)。
export interface HipolabsUniversitiesLicenseCheck { source: 'hipolabs-universities'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHipolabsUniversitiesLicenseCheck(catalogSha256: string, lic: any): HipolabsUniversitiesLicenseCheck {
  if (!lic || lic.source !== 'hipolabs-universities' || lic.verdict !== 'checked-restricted') throw new Error('hipolabs-universities license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hipolabs-universities license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('hipolabs-universities license commercial/attribution');
  if (!String(lic.license).includes('MIT License') || !String(lic.license).includes('Hipo') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('hipolabs-universities license name');
  if (!String(lic.institution).includes('Hipo')) throw new Error('hipolabs-universities institution');
  const urls = ['https://raw.githubusercontent.com/Hipo/university-domains-list/master/README.md', 'https://raw.githubusercontent.com/Hipo/university-domains-list/master/LICENSE.txt'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hipolabs-universities license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hipolabs-universities license accepted/price');
  return lic as HipolabsUniversitiesLicenseCheck;
}
