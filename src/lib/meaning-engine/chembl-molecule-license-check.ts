// ChEMBL 生物活性分子许可/机构核查校验（CMD254·liudi-real-s1bh-1225）
// 许可 checked：EMBL-EBI Terms of Use（30,260B）明示 Data
// Resources and Tools freely available，EMBL-EBI 对贡献数据
// 不施加超出数据所有者条款的额外限制，并期望在出版物/服务/
// 产品中署名；资源专属条款冲突时优先，已抓页面未见 ChEMBL
// 专属许可声明，故商用再分发不假设 commercialAll=false、
// attributionRequired=true，涉商用停报掌舵人，不冒充已售卖/
// 已验收。机构 EMBL's European Bioinformatics Institute
// (EMBL-EBI)，欧洲分子生物学实验室（EMBL）的一部分
// （about 页 40,865B 同入证据）。
export interface ChemblLicenseCheck { source: 'chembl-molecule'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateChemblLicenseCheck(catalogSha256: string, lic: any): ChemblLicenseCheck {
  if (!lic || lic.source !== 'chembl-molecule' || lic.verdict !== 'checked') throw new Error('chembl-molecule license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('chembl-molecule license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('chembl-molecule license commercial/attribution');
  if (!String(lic.license).includes('EMBL-EBI Terms of Use') || !String(lic.license).includes('freely available') || !String(lic.license).includes('commercialAll=false')) throw new Error('chembl-molecule license name');
  if (!String(lic.institution).includes('European Bioinformatics Institute')) throw new Error('chembl-molecule institution');
  const urls = ['https://www.ebi.ac.uk/about/terms-of-use', 'https://www.ebi.ac.uk/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('chembl-molecule license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('chembl-molecule license accepted/price');
  return lic as ChemblLicenseCheck;
}
