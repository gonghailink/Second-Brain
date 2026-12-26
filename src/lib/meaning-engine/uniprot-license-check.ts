// UniProt 许可核查校验（CMD254·liudi-real-s6aj-1225）
// rest.uniprot.org/help/license：数据库可版权部分 CC BY 4.0；免责声明明示
// 不能提供无限制许可，部分数据可能受专利或其它权利覆盖，医疗/遗传信息仅
// 研究/教育/信息用途。commercialAll=false 单列不冒充全商用，署名必需，
// 涉商用停报掌舵人。机构 rest.uniprot.org/help/about 明示 UniProt
// Consortium（EMBL-EBI / SIB / PIR）。
export interface UniprotLicenseCheck { source: 'uniprot'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUniprotLicenseCheck(catalogSha256: string, lic: any): UniprotLicenseCheck {
  if (!lic || lic.source !== 'uniprot' || lic.verdict !== 'checked-restricted') throw new Error('uniprot license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('uniprot license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('uniprot license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0')) throw new Error('uniprot license name');
  if (!String(lic.institution).includes('UniProt Consortium') || !String(lic.institution).includes('EMBL-EBI')) throw new Error('uniprot institution');
  const urls = ['https://rest.uniprot.org/help/license', 'https://rest.uniprot.org/help/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('uniprot license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('uniprot license accepted/price');
  return lic as UniprotLicenseCheck;
}
