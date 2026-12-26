// Lorem Picsum 照片目录 许可/机构核查校验（CMD254·liudi-real-s1m71-1225）
// 许可 checked-restricted：picsum-photos 软件 MIT
// （须保留版权/许可声明），主页明示图片来自
// Unsplash；托管照片/目录数据在 picsum.photos
// 无单独 blanket 商用再分发许可，Unsplash 图片
// 条款本席未清，不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 David Marby & Nijiko
// Yonskai（picsum.photos，DMarby/picsum-photos）。
export interface PicsumLicenseCheck { source: 'picsum'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePicsumLicenseCheck(catalogSha256: string, lic: any): PicsumLicenseCheck {
  if (!lic || lic.source !== 'picsum' || lic.verdict !== 'checked-restricted') throw new Error('picsum license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('picsum license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('picsum license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MIT') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('Unsplash')) throw new Error('picsum license name');
  if (!String(lic.institution).includes('David Marby')) throw new Error('picsum institution');
  const urls = ['https://picsum.photos/', 'https://api.github.com/repos/DMarby/picsum-photos'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('picsum license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('picsum license accepted/price');
  return lic as PicsumLicenseCheck;
}
