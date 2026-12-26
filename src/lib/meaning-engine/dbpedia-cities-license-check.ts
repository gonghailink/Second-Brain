// DBpedia 城市实体许可/机构核查校验（CMD254·liudi-real-s2m18-1225）
// 许可 checked-restricted：官方 About 页（www.dbpedia.org/about/
// HTTP200）明示 DBpedia 从 Wikipedia 抽取结构化信息、以
// Creative Commons Attribution-ShareAlike 3.0 License 与 GNU Free
// Documentation License 条款提供；CC BY-SA 带署名+相同方式共享
// （copyleft）义务、GFDL 亦有共享义务，未给无条件 blanket 商用
// 再分发许可，故 commercialAll=false 商用停报掌舵人、
// attributionRequired=true。机构 DBpedia Association。
// 第二证据官方 Resources 页 HTTP200。
export interface DbpediaLicenseCheck { source: 'dbpedia-cities'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDbpediaLicenseCheck(catalogSha256: string, lic: any): DbpediaLicenseCheck {
  if (!lic || lic.source !== 'dbpedia-cities' || lic.verdict !== 'checked-restricted') throw new Error('dbpedia license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('dbpedia license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('dbpedia license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('CC BY-SA 3.0') || !String(lic.license).includes('ShareAlike') || !String(lic.license).includes('no blanket')) throw new Error('dbpedia license name');
  if (!String(lic.institution).includes('DBpedia Association')) throw new Error('dbpedia institution');
  const urls = ['https://www.dbpedia.org/about/', 'https://www.dbpedia.org/resources/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('dbpedia license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('dbpedia license accepted/price');
  return lic as DbpediaLicenseCheck;
}
