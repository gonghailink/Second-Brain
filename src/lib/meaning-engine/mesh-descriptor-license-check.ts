// MeSH 描述符目录 许可/机构核查校验（CMD254·liudi-real-s6k86-1225）
// 许可 checked-restricted：美国政府作品在美国不受
// 版权保护、可自由使用复制，请求署名 NLM 为来源；
// 但 NLM 站内含私人/公司/组织贡献或授权内容可能受
// 版权保护，NLM 数据条款（无收费、署名 Courtesy of
// the U.S. National Library of Medicine、不暗示背书、
// 保持最新版）明示于 FTP 下载数据，未清 lookup API
// blanket 商用再分发许可，不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 NLM/NIH，MeSH 由 NLM 产出。
export interface MeshDescriptorLicenseCheck { source: 'mesh-descriptor'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMeshDescriptorLicenseCheck(catalogSha256: string, lic: any): MeshDescriptorLicenseCheck {
  if (!lic || lic.source !== 'mesh-descriptor' || lic.verdict !== 'checked-restricted') throw new Error('mesh-descriptor license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('mesh-descriptor license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('mesh-descriptor license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('not subject to copyright') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('acknowledgment')) throw new Error('mesh-descriptor license name');
  if (!String(lic.institution).includes('National Library of Medicine')) throw new Error('mesh-descriptor institution');
  const urls = ['https://www.nlm.nih.gov/web_policies.html', 'https://www.nlm.nih.gov/databases/download/terms_and_conditions.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('mesh-descriptor license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('mesh-descriptor license accepted/price');
  return lic as MeshDescriptorLicenseCheck;
}
