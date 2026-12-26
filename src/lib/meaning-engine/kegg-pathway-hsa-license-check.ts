// KEGG 人类通路许可/机构核查校验（CMD254·liudi-real-s6k50-1225）
// 许可 checked-restricted：官方 Copyright and Disclaimer
// 页明示 KEGG is an original database product, copyright
// Kanehisa Laboratories；学术用户可免费使用网站，提供
// 服务须 academic service provider license；非学术使用
// requires a commercial license（经 Pathway Solutions），
// KEGG 不是公共数据库。不假设 blanket 商用再分发：
// commercialAll=false 商用停报掌舵人，
// attributionRequired=true。本门只收 id/name。
// 机构 Kanehisa Laboratories（KEGG: Kyoto Encyclopedia
// of Genes and Genomes）。
export interface KeggPathwayHsaLicenseCheck { source: 'kegg-pathway-hsa'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateKeggPathwayHsaLicenseCheck(catalogSha256: string, lic: any): KeggPathwayHsaLicenseCheck {
  if (!lic || lic.source !== 'kegg-pathway-hsa' || lic.verdict !== 'checked-restricted') throw new Error('kegg-pathway-hsa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('kegg-pathway-hsa license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('kegg-pathway-hsa license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('copyright Kanehisa Laboratories') || !String(lic.license).includes('Non-academic use of KEGG requires a commercial license') || !String(lic.license).includes('id/name only')) throw new Error('kegg-pathway-hsa license name');
  if (!String(lic.institution).includes('Kanehisa Laboratories') || !String(lic.institution).includes('Kyoto Encyclopedia of Genes and Genomes')) throw new Error('kegg-pathway-hsa institution');
  const urls = ['https://www.kegg.jp/kegg/legal.html', 'https://www.kegg.jp/kegg/rest/keggapi.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('kegg-pathway-hsa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('kegg-pathway-hsa license accepted/price');
  return lic as KeggPathwayHsaLicenseCheck;
}
