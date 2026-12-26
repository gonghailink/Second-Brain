// RCSB PDB 结构条目检索许可/机构核查校验（CMD254·liudi-real-s1e1-1225）
// 许可 checked：wwPDB/RCSB PDB usage policy 明示 PDB archive 数据
// 文件与 RCSB PDB programmatic APIs 数据按 CC0 1.0 公共领域放弃，
// commercialAll=true 仅 PDB archive/API 数据范围；源自 integrated
// external resource 者循数据提供方许可、已排除在外。署名原作者为
// 鼓励非许可条件，attributionRequired=false。机构：RCSB PDB
// (Research Collaboratory for Structural Bioinformatics PDB) 运营
// 全球 PDB archive 的 US data center、为 wwPDB 成员（About 核）。
export interface RcsbLicenseCheck { source: 'rcsb-pdb-entries'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateRcsbLicenseCheck(catalogSha256: string, lic: any): RcsbLicenseCheck {
  if (!lic || lic.source !== 'rcsb-pdb-entries' || lic.verdict !== 'checked') throw new Error('rcsb-pdb-entries license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('rcsb-pdb-entries license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('rcsb-pdb-entries license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0') || !String(lic.license).includes('integrated external resource') || !String(lic.license).includes('only for PDB archive/API data scope')) throw new Error('rcsb-pdb-entries license name');
  if (!String(lic.institution).includes('Research Collaboratory for Structural Bioinformatics') || !String(lic.institution).includes('US data center') || !String(lic.institution).includes('wwPDB')) throw new Error('rcsb-pdb-entries institution');
  const urls = ['https://www.rcsb.org/pages/policies', 'https://www.wwpdb.org/about/usage-policies', 'https://www.rcsb.org/pages/about-us/index'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('rcsb-pdb-entries license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('rcsb-pdb-entries license accepted/price');
  return lic as RcsbLicenseCheck;
}
