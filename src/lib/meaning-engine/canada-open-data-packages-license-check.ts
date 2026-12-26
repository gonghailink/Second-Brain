// Canada Open Government 数据集许可/机构核查校验
// （CMD254·liudi-real-s1f4-1225）
// 许可 checked：样本三条 license_id 均为 ca-ogl-lgo；官方
// Open Government Licence - Canada 载 worldwide, royalty-free,
// perpetual, non-exclusive licence to use the Information,
// including for commercial purposes，须 acknowledge the source
// 并附 attribution statement（无指定署名句时用 Contains
// information licensed under the Open Government Licence –
// Canada）；豁免 personal information/第三方权利/名称徽章
// logo/其他知识产权。故 commercialAll=true 仅指 ca-ogl-lgo
// 许可数据集口径、attributionRequired=true，非全目录一揽子。
// 机构：Government of Canada Open Government 门户，About
// Open Government 页载 From: Treasury Board of Canada
// Secretariat。
export interface CanadaOpenDataPackagesLicenseCheck { source: 'canada-open-data-packages'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCanadaOpenDataPackagesLicenseCheck(catalogSha256: string, lic: any): CanadaOpenDataPackagesLicenseCheck {
  if (!lic || lic.source !== 'canada-open-data-packages' || lic.verdict !== 'checked') throw new Error('canada-open-data-packages license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('canada-open-data-packages license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('canada-open-data-packages license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence - Canada') || !String(lic.license).includes('including for commercial purposes') || !String(lic.license).includes('acknowledge the source') || !String(lic.license).includes('ca-ogl-lgo datasets only')) throw new Error('canada-open-data-packages license name');
  if (!String(lic.institution).includes('Government of Canada') || !String(lic.institution).includes('Treasury Board of Canada Secretariat')) throw new Error('canada-open-data-packages institution');
  const urls = ['https://open.canada.ca/en/open-government-licence-canada', 'https://open.canada.ca/en/about-open-government'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('canada-open-data-packages license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('canada-open-data-packages license accepted/price');
  return lic as CanadaOpenDataPackagesLicenseCheck;
}
