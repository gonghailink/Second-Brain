// DictionaryAPI 许可/机构核查校验（CMD254·liudi-real-s6i1-1225）
// 许可 checked-restricted：官网 dictionaryapi.dev 明示
// "Dictionary API is—and always will be—free"、供建游戏/学习
// 应用，官网链接的 GitHub 仓库 meetDeveloper/googleDictionaryAPI
// 载 GPL-3.0（软件许可）；官网与仓库均未给词条释义数据
// 一揽子商用再分发声明，也未明示署名要求。故
// commercialAll=false、attributionRequired=false，商用停报
// 掌舵人。机构：Free Dictionary API (dictionaryapi.dev)。
export interface DictionaryApiEntriesLicenseCheck { source: 'dictionaryapi-entries'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDictionaryApiEntriesLicenseCheck(catalogSha256: string, lic: any): DictionaryApiEntriesLicenseCheck {
  if (!lic || lic.source !== 'dictionaryapi-entries' || lic.verdict !== 'checked-restricted') throw new Error('dictionaryapi-entries license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('dictionaryapi-entries license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('dictionaryapi-entries license commercial/attribution');
  if (!String(lic.license).includes('Free Dictionary API') || !String(lic.license).includes('GPL-3.0') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('dictionaryapi-entries license name');
  if (!String(lic.institution).includes('Free Dictionary API')) throw new Error('dictionaryapi-entries institution');
  const urls = ['https://dictionaryapi.dev/', 'https://raw.githubusercontent.com/meetDeveloper/googleDictionaryAPI/master/LICENSE'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('dictionaryapi-entries license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('dictionaryapi-entries license accepted/price');
  return lic as DictionaryApiEntriesLicenseCheck;
}
