// Chuck Norris 笑话分类 许可/机构核查校验（CMD254·liudi-real-s2m65-1225）
// 许可 checked-restricted：首页明示 free JSON API、
// chucknorris.io is free and will always be，但未给
// 数据许可/再分发授权；legal disclaimer 明示与
// Chuck Norris 及影视公司无隶属，商标/版权归各自
// 所有者，材料仅供幽默娱乐（讽刺）、不必然为真；
// 无 blanket 商用数据再分发许可。
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人。机构 chucknorris.io by Mathias
// Schilling (@matchilling)，Jugendstil.io 赞助。
export interface ChucknorrisCategoriesLicenseCheck { source: 'chucknorris-categories'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateChucknorrisCategoriesLicenseCheck(catalogSha256: string, lic: any): ChucknorrisCategoriesLicenseCheck {
  if (!lic || lic.source !== 'chucknorris-categories' || lic.verdict !== 'checked-restricted') throw new Error('chucknorris-categories license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('chucknorris-categories license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('chucknorris-categories license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('satire') || !String(lic.license).includes('no blanket')) throw new Error('chucknorris-categories license name');
  if (!String(lic.institution).includes('Mathias Schilling') || !String(lic.institution).includes('not affiliated')) throw new Error('chucknorris-categories institution');
  const urls = ['https://api.chucknorris.io/', 'https://api.chucknorris.io/privacy', 'https://github.com/chucknorris-io'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('chucknorris-categories license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('chucknorris-categories license accepted/price');
  return lic as ChucknorrisCategoriesLicenseCheck;
}
