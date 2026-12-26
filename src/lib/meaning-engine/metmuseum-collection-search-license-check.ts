// Met 博物馆馆藏检索许可/机构核查校验（CMD254·liudi-real-s2m38-1225）
// 许可 checked：官方 Collection API 文档页与 Open Access
// 仓 README 明示 select datasets unrestricted commercial and
// noncommercial use、Creative Commons Zero (CC0) 弃权、
// any media without permission or fee，含受版权作品的
// identifying data；本门只收 objectId identifying data。
// commercialAll=true 仅源口径（≠已售/已验收）、
// attributionRequired=false（CC0 不强制署名）。
// metmuseum.org Open Access 页本席 HTTP429 未绕。
// 机构 The Metropolitan Museum of Art（官方页实读）。
export interface MetmuseumCollectionSearchLicenseCheck { source: 'metmuseum-collection-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMetmuseumCollectionSearchLicenseCheck(catalogSha256: string, lic: any): MetmuseumCollectionSearchLicenseCheck {
  if (!lic || lic.source !== 'metmuseum-collection-search' || lic.verdict !== 'checked') throw new Error('metmuseum-collection-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('metmuseum-collection-search license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('metmuseum-collection-search license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('unrestricted commercial and noncommercial use') || !String(lic.license).includes('Creative Commons Zero') || !String(lic.license).includes('without permission or fee') || !String(lic.license).includes('identifying data')) throw new Error('metmuseum-collection-search license name');
  if (!String(lic.institution).includes('The Metropolitan Museum of Art')) throw new Error('metmuseum-collection-search institution');
  const urls = ['https://metmuseum.github.io/', 'https://raw.githubusercontent.com/metmuseum/openaccess/master/README.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('metmuseum-collection-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('metmuseum-collection-search license accepted/price');
  return lic as MetmuseumCollectionSearchLicenseCheck;
}
