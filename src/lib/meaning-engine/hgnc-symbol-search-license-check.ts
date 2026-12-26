// HGNC 人类基因符号检索许可/机构核查校验（CMD254·liudi-real-s3k38-1225）
// 许可 checked：官方 About 页明示 No restrictions are imposed on
// access to, or use of, the data，NIH 资助条件为 nomenclature and
// information freely available to all，Anyone may use the HGNC data，
// 请求引用 HUGO Gene Nomenclature Committee at the University of
// Cambridge 与网站 URL。故 commercialAll=true 仅源口径（≠已售/已验收），
// attributionRequired=true（按官方请求引用）。
// 机构 HUGO Gene Nomenclature Committee at the University of Cambridge，
// 非营利、US National Human Genome Research Institute (NHGRI) 资助、
// under the auspices of HUGO（官方页实读）。
export interface HgncSymbolSearchLicenseCheck { source: 'hgnc-symbol-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHgncSymbolSearchLicenseCheck(catalogSha256: string, lic: any): HgncSymbolSearchLicenseCheck {
  if (!lic || lic.source !== 'hgnc-symbol-search' || lic.verdict !== 'checked') throw new Error('hgnc-symbol-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hgnc-symbol-search license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('hgnc-symbol-search license commercial/attribution');
  if (!String(lic.license).includes('No restrictions are imposed') || !String(lic.license).includes('freely available to all') || !String(lic.license).includes('Anyone may use the HGNC data')) throw new Error('hgnc-symbol-search license name');
  if (!String(lic.institution).includes('HUGO Gene Nomenclature Committee') || !String(lic.institution).includes('University of Cambridge') || !String(lic.institution).includes('National Human Genome Research Institute')) throw new Error('hgnc-symbol-search institution');
  const urls = ['https://www.genenames.org/', 'https://www.genenames.org/about/', 'https://www.genenames.org/download/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hgnc-symbol-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hgnc-symbol-search license accepted/price');
  return lic as HgncSymbolSearchLicenseCheck;
}
