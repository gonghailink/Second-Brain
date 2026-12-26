// PokéAPI 宝可梦物种许可/机构核查校验（CMD254·liudi-real-s2e2-1225）
// 许可 checked-restricted：官方 LICENSE.md 为 BSD 式软件许可
// （再分发须保留版权声明），Pokémon 及角色名是 Nintendo 商标，
// 官网称 free open-source RESTful API 但未给数据一揽子商用
// 再分发声明，故 commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构：PokéAPI contributors 开源项目。
export interface PokeapiLicenseCheck { source: 'pokeapi-pokemon'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePokeapiLicenseCheck(catalogSha256: string, lic: any): PokeapiLicenseCheck {
  if (!lic || lic.source !== 'pokeapi-pokemon' || lic.verdict !== 'checked-restricted') throw new Error('pokeapi-pokemon license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('pokeapi-pokemon license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('pokeapi-pokemon license commercial/attribution');
  if (!String(lic.license).includes('trademarks of Nintendo') || !String(lic.license).includes('retain the above copyright notice') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('pokeapi-pokemon license name');
  if (!String(lic.institution).includes('PokéAPI contributors') || !String(lic.institution).includes('open-source')) throw new Error('pokeapi-pokemon institution');
  const urls = ['https://pokeapi.co/', 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/LICENSE.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('pokeapi-pokemon license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('pokeapi-pokemon license accepted/price');
  return lic as PokeapiLicenseCheck;
}
