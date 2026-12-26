// Cleveland Museum of Art 许可核查校验（CMD254·liudi-real-s3ak-1225）
// clevelandart.org/open-access：高清图像与馆藏数据以 Creative Commons Zero
// (CC0) 发布，open access 内容无版权与许可限制、免许可使用，引用仅为
// CMA 感谢（appreciate）非强制；商标未经事先批准不得使用，CC0 不含商标。
// openaccess-api.clevelandart.org：数据集供 unrestricted commercial and
// noncommercial use。commercialAll=true 仅指本源 CC0 范围（样本 3/3
// share_license_status=CC0），非全部馆藏（open access 约过半、逐年更新）。
export interface ClevelandArtLicenseCheck { source: 'cleveland-museum-of-art'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateClevelandArtLicenseCheck(catalogSha256: string, lic: any): ClevelandArtLicenseCheck {
  if (!lic || lic.source !== 'cleveland-museum-of-art' || lic.verdict !== 'checked') throw new Error('cleveland-art license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cleveland-art license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('cleveland-art license commercial/attribution');
  if (!String(lic.license).includes('CC0') || !String(lic.license).includes('unrestricted commercial')) throw new Error('cleveland-art license name');
  if (!String(lic.institution).includes('Cleveland Museum of Art')) throw new Error('cleveland-art institution');
  const urls = ['https://www.clevelandart.org/open-access', 'https://openaccess-api.clevelandart.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cleveland-art license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cleveland-art license accepted/price');
  return lic as ClevelandArtLicenseCheck;
}
