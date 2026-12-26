// Rick and Morty 许可/机构核查校验（CMD254·liudi-real-s1h2-1225）
// 许可 checked-restricted：官方 about 页载 This API is open
// source and uses a BSD license，但 Rick and Morty is created
// by Justin Roiland and Dan Harmon for Adult Swim，data and
// images are used without claim of ownership and belong to
// their respective owners；官方仓 LICENSE.md 为 BSD 软件许可
// （Copyright (c) 2018, Axel Fuhrmann，须保留版权声明），未给
// 角色名录数据一揽子商用再分发声明。故 commercialAll=false、
// attributionRequired=true，商用停报掌舵人。机构：Rick and
// Morty API by Axel Fuhrmann（Talita 为数据科学家，about 页佐证）。
export interface RickAndMortyCharactersLicenseCheck { source: 'rickandmorty-characters'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateRickAndMortyCharactersLicenseCheck(catalogSha256: string, lic: any): RickAndMortyCharactersLicenseCheck {
  if (!lic || lic.source !== 'rickandmorty-characters' || lic.verdict !== 'checked-restricted') throw new Error('rickandmorty-characters license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('rickandmorty-characters license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('rickandmorty-characters license commercial/attribution');
  if (!String(lic.license).includes('BSD license') || !String(lic.license).includes('without claim of ownership') || !String(lic.license).includes('Adult Swim') || !String(lic.license).includes('retain the above copyright notice')) throw new Error('rickandmorty-characters license name');
  if (!String(lic.institution).includes('Axel Fuhrmann')) throw new Error('rickandmorty-characters institution');
  const urls = ['https://rickandmortyapi.com/about', 'https://raw.githubusercontent.com/afuh/rick-and-morty-api/master/LICENSE.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('rickandmorty-characters license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('rickandmorty-characters license accepted/price');
  return lic as RickAndMortyCharactersLicenseCheck;
}
