// PubMed 文献检索许可/机构核查校验（CMD254·liudi-real-s1d3-1225）
// 许可 checked-restricted：NCBI Policies 载 NCBI 本身对库内数据
// 使用/分发不设限制、美国政府信息属 public domain、NLM 页信息
// 可自由分发复制但请求适当致谢；同时原始数据提交者/出版商对
// 摘要等内容可能保有版权，须逐件核。无无条件商用再分发，
// commercialAll=false，attributionRequired=true，商用停报掌舵人。
// 机构：PubMed 由 NCBI 开发维护，隶属 NLM/NIH（PubMed About 核）。
export interface PubmedEsearchLicenseCheck { source: 'pubmed-esearch'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePubmedEsearchLicenseCheck(catalogSha256: string, lic: any): PubmedEsearchLicenseCheck {
  if (!lic || lic.source !== 'pubmed-esearch' || lic.verdict !== 'checked-restricted') throw new Error('pubmed-esearch license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('pubmed-esearch license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('pubmed-esearch license commercial/attribution');
  if (!String(lic.license).includes('no restrictions') || !String(lic.license).includes('public domain') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('pubmed-esearch license name');
  if (!String(lic.institution).includes('National Center for Biotechnology Information') || !String(lic.institution).includes('National Library of Medicine')) throw new Error('pubmed-esearch institution');
  const urls = ['https://www.ncbi.nlm.nih.gov/home/about/policies/', 'https://pubmed.ncbi.nlm.nih.gov/about/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('pubmed-esearch license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('pubmed-esearch license accepted/price');
  return lic as PubmedEsearchLicenseCheck;
}
