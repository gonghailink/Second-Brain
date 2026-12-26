// Crossref 第一百三十八门许可/机构核查校验（CMD254·liudi-real-s1k5-1225）
// 许可 checked-open：Crossref 官方 Metadata Retrieval 页明示
// almost all metadata reusable without restriction，多数元数据为
// facts 不受版权、public domain (CC0)；例外 abstracts 属
// publisher/author copyright，本门样本不收 abstract/author 明细，
// 故 commercialAll=true 仅限书目元数据字段口径，
// attributionRequired=false；全文/摘要不在此列不冒充。
// 机构：Crossref，not-for-profit membership organisation。
export interface CrossrefWorksLicenseCheck { source: 'crossref-works'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-open'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCrossrefWorksLicenseCheck(catalogSha256: string, lic: any): CrossrefWorksLicenseCheck {
  if (!lic || lic.source !== 'crossref-works' || lic.verdict !== 'checked-open') throw new Error('crossref-works license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('crossref-works license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('crossref-works license commercial/attribution');
  if (!String(lic.license).includes('reusable without restriction') || !String(lic.license).includes('CC0') || !String(lic.license).includes('abstracts')) throw new Error('crossref-works license name');
  if (!String(lic.institution).includes('Crossref') || !String(lic.institution).includes('not-for-profit')) throw new Error('crossref-works institution');
  const urls = ['https://www.crossref.org/documentation/retrieve-metadata/', 'https://www.crossref.org/about/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('crossref-works license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('crossref-works license accepted/price');
  return lic as CrossrefWorksLicenseCheck;
}
