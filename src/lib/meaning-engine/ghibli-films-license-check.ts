// Studio Ghibli 影片许可/机构核查校验（CMD254·liudi-real-s3i6-1225）
// 许可 checked-restricted：仓库 LICENSE 为 MIT（Copyright (c)
// 2013 typicode，JSON Server 软件件），复制软件须保留版权与
// 许可声明；影片目录数据权利归 Studio Ghibli，无一揽子商用
// 再分发声明。故 commercialAll=false、attributionRequired=true
// （MIT 声明保留），商用停报掌舵人。
// 机构：Studio Ghibli API (janaipakos/ghibliapi，2022-12-01
// 已归档；影片数据 Studio Ghibli)。
export interface GhibliFilmsLicenseCheck { source: 'ghibli-films'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGhibliFilmsLicenseCheck(catalogSha256: string, lic: any): GhibliFilmsLicenseCheck {
  if (!lic || lic.source !== 'ghibli-films' || lic.verdict !== 'checked-restricted') throw new Error('ghibli-films license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ghibli-films license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ghibli-films license commercial/attribution');
  if (!String(lic.license).includes('MIT License') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('ghibli-films license name');
  if (!String(lic.institution).includes('Studio Ghibli')) throw new Error('ghibli-films institution');
  const urls = ['https://raw.githubusercontent.com/janaipakos/ghibliapi/master/README.md', 'https://raw.githubusercontent.com/janaipakos/ghibliapi/master/LICENSE'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ghibli-films license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ghibli-films license accepted/price');
  return lic as GhibliFilmsLicenseCheck;
}
