// JokeAPI 笑话目录 许可/机构核查校验（CMD254·liudi-real-s6k78-1225）
// 许可 checked-restricted：文档与软件由 Sv443 以 MIT
// 许可（须保留版权/许可声明），但托管笑话数据无单独
// blanket 商用再分发许可，笑话为社区投稿，不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Sv443 / Sv443 Network
// （jokeapi.dev，github.com/Sv443-Network/JokeAPI）。
export interface JokeapiLicenseCheck { source: 'jokeapi'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateJokeapiLicenseCheck(catalogSha256: string, lic: any): JokeapiLicenseCheck {
  if (!lic || lic.source !== 'jokeapi' || lic.verdict !== 'checked-restricted') throw new Error('jokeapi license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('jokeapi license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('jokeapi license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MIT') || !String(lic.license).includes('no blanket')) throw new Error('jokeapi license name');
  if (!String(lic.institution).includes('Sv443')) throw new Error('jokeapi institution');
  const urls = ['https://jokeapi.dev/', 'https://sv443.net/LICENSE', 'https://api.github.com/repos/Sv443/JokeAPI'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('jokeapi license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('jokeapi license accepted/price');
  return lic as JokeapiLicenseCheck;
}
