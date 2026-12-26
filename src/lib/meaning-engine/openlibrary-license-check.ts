// Open Library 许可/机构核查校验（CMD254·liudi-real-s2au-1225）
// 许可 checked：官方 FAQ 明示 "Who owns the Open Library
// catalog? You do! Our catalog was created by the generous
// donations of libraries who dedicated their data into the
// public domain... contributions... CC0 1.0 Universal license"。
// commercialAll=true 仅指目录/书目数据本源范围（不含图书全文/
// 封面），attributionRequired=false（CC0 无署名义务），
// 不冒充已售卖/已验收。机构：Open Library 为 non-profit
// Internet Archive 项目（about 页明示，API 页页脚 501(c)(3)）。
export interface OpenLibraryLicenseCheck { source: 'openlibrary'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenLibraryLicenseCheck(catalogSha256: string, lic: any): OpenLibraryLicenseCheck {
  if (!lic || lic.source !== 'openlibrary' || lic.verdict !== 'checked') throw new Error('openlibrary license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openlibrary license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('openlibrary license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0 Universal')) throw new Error('openlibrary license name');
  if (!String(lic.institution).includes('Internet Archive')) throw new Error('openlibrary institution');
  const urls = ['https://openlibrary.org/help/faq/using', 'https://openlibrary.org/about', 'https://openlibrary.org/developers/api'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openlibrary license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openlibrary license accepted/price');
  return lic as OpenLibraryLicenseCheck;
}
