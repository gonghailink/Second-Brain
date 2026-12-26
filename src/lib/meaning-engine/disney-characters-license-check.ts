// Disney 角色目录 许可/机构核查校验（CMD254·liudi-real-s1m59-1225）
// 许可 checked-restricted：官方 About 页明示项目
// 开源 BSD license（代码，须保留版权/许可声明），
// 但项目不主张数据/图片任何所有权，Disney 与角色
// 为 Walt Disney Company 商标，信息收集自 Disney
// Wiki；角色数据/图片无 blanket 商用再分发许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Manu Castrillon 与 Disney
// 粉丝贡献者（非官方粉丝项目，非 Walt Disney）。
export interface DisneyCharactersLicenseCheck { source: 'disney-characters'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDisneyCharactersLicenseCheck(catalogSha256: string, lic: any): DisneyCharactersLicenseCheck {
  if (!lic || lic.source !== 'disney-characters' || lic.verdict !== 'checked-restricted') throw new Error('disney-characters license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('disney-characters license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('disney-characters license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('BSD license') || !String(lic.license).includes('no blanket')) throw new Error('disney-characters license name');
  if (!String(lic.institution).includes('Manu Castrillon')) throw new Error('disney-characters institution');
  const urls = ['https://disneyapi.dev/about/', 'https://disneyapi.dev/', 'https://disneyapi.dev/docs/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('disney-characters license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('disney-characters license accepted/price');
  return lic as DisneyCharactersLicenseCheck;
}
