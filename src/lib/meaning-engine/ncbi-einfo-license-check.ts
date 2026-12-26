// NCBI EInfo 数据库目录 许可/机构核查校验（CMD254·liudi-real-s6k82-1225）
// 许可 checked-restricted：美国政府在 NCBI/NLM 页
// 创建的信息属 public domain，可自由分发复制、
// 请求适当 acknowledgment NLM；但站内资源含个人/
// 公司/组织贡献或授权材料可能受版权保护，部分
// 原始数据提交者可能主张专利/版权等权利，未清
// blanket 商用再分发许可，不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 NCBI/NLM/NIH。
export interface NcbiEinfoLicenseCheck { source: 'ncbi-einfo'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNcbiEinfoLicenseCheck(catalogSha256: string, lic: any): NcbiEinfoLicenseCheck {
  if (!lic || lic.source !== 'ncbi-einfo' || lic.verdict !== 'checked-restricted') throw new Error('ncbi-einfo license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ncbi-einfo license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ncbi-einfo license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('public domain') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('acknowledgment')) throw new Error('ncbi-einfo license name');
  if (!String(lic.institution).includes('National Center for Biotechnology Information')) throw new Error('ncbi-einfo institution');
  const urls = ['https://www.ncbi.nlm.nih.gov/home/about/policies/', 'https://www.ncbi.nlm.nih.gov/books/NBK25501/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ncbi-einfo license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ncbi-einfo license accepted/price');
  return lic as NcbiEinfoLicenseCheck;
}
