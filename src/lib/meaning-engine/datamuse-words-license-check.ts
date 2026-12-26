// Datamuse 许可/机构核查校验（CMD254·liudi-real-s2h4-1225）
// 许可 checked-restricted：官方 API 页载 offered free to
// developers for more than a decade，2027-02-01 起须 API
// key、每 key 每日 100,000 requests 上限；现为 strictly
// read-only、token not required；未给词义关联数据一揽子
// 商用再分发声明（底层源含 WordNet/Wiktionary）。故
// commercialAll=false、attributionRequired=false，商用
// 停报掌舵人。机构：Datamuse API v1.1 created by Doug
// Beeferman（2016-12-05 定版）；/about 探针 404 如实记录。
export interface DatamuseWordsLicenseCheck { source: 'datamuse-words'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDatamuseWordsLicenseCheck(catalogSha256: string, lic: any): DatamuseWordsLicenseCheck {
  if (!lic || lic.source !== 'datamuse-words' || lic.verdict !== 'checked-restricted') throw new Error('datamuse-words license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('datamuse-words license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('datamuse-words license commercial/attribution');
  if (!String(lic.license).includes('free to developers') || !String(lic.license).includes('February 1, 2027') || !String(lic.license).includes('100,000 requests per day') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('datamuse-words license name');
  if (!String(lic.institution).includes('Doug Beeferman')) throw new Error('datamuse-words institution');
  const urls = ['https://www.datamuse.com/api/', 'https://www.datamuse.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('datamuse-words license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('datamuse-words license accepted/price');
  return lic as DatamuseWordsLicenseCheck;
}
