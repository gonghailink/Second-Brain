// EBI OLS 许可/机构核查校验（CMD254·liudi-real-s6c1-1225）
// 许可 checked-restricted：EMBL-EBI Terms of Use 明示对他人生成
// 数据不加超出数据所有者条款的额外限制、期望署名；逐本体许可
// 归本体所有者（样本 config.license 为 null），无一揽子商用
// 再分发声明。commercialAll=false，attributionRequired=true，
// 商用逐本体核停报掌舵人。机构：EMBL-EBI (European
// Bioinformatics Institute) 的 Ontology Lookup Service (OLS)；
// OLS about 页为 JS 壳如实登记，以 Terms 页+官方 API 为据。
export interface EbiOlsLicenseCheck { source: 'ebi-ols-ontologies'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEbiOlsLicenseCheck(catalogSha256: string, lic: any): EbiOlsLicenseCheck {
  if (!lic || lic.source !== 'ebi-ols-ontologies' || lic.verdict !== 'checked-restricted') throw new Error('ebi-ols license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ebi-ols license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ebi-ols license commercial/attribution');
  if (!String(lic.license).includes('no additional restriction') || !String(lic.license).includes('per-ontology') || !String(lic.license).includes('attribution expected')) throw new Error('ebi-ols license name');
  if (!String(lic.institution).includes('EMBL-EBI') || !String(lic.institution).includes('Ontology Lookup Service')) throw new Error('ebi-ols institution');
  const urls = ['https://www.ebi.ac.uk/about/terms-of-use', 'https://www.ebi.ac.uk/ols4/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ebi-ols license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ebi-ols license accepted/price');
  return lic as EbiOlsLicenseCheck;
}
