// Wikipedia 条目搜索许可/机构核查校验（CMD254·liudi-real-s6c9-1225）
// 许可 checked-restricted：Wikipedia:Copyrights 载文本以 CC BY-SA 4.0
// 与 GFDL 双许可发布，须署名+相同方式共享，媒体文件许可逐件不同；
// 商用须守条件，非无条件一揽子。commercialAll=false，
// attributionRequired=true，商用停报掌舵人。
// 机构：Wikimedia Foundation, Inc. 运营 Wikipedia（Wikipedia:About 核）。
export interface WikipediaSearchLicenseCheck { source: 'wikipedia-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWikipediaSearchLicenseCheck(catalogSha256: string, lic: any): WikipediaSearchLicenseCheck {
  if (!lic || lic.source !== 'wikipedia-search' || lic.verdict !== 'checked-restricted') throw new Error('wikipedia-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('wikipedia-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('wikipedia-search license commercial/attribution');
  if (!String(lic.license).includes('CC BY-SA 4.0') || !String(lic.license).includes('share-alike') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('wikipedia-search license name');
  if (!String(lic.institution).includes('Wikimedia Foundation')) throw new Error('wikipedia-search institution');
  const urls = ['https://en.wikipedia.org/wiki/Wikipedia:Copyrights', 'https://en.wikipedia.org/wiki/Wikipedia:About'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('wikipedia-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('wikipedia-search license accepted/price');
  return lic as WikipediaSearchLicenseCheck;
}
