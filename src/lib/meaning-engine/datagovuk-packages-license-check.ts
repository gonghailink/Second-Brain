// data.gov.uk 许可/机构核查校验（CMD254·liudi-real-s3bu-1225）
// 许可 checked-restricted：官方 about 页明示站点内容 OGL v3.0（另有
// 说明除外），再发布须满足 OGL 或覆盖该数据集的另一许可条件；逐数据集
// 许可、样本 license_id 均 null，无一揽子商用再分发。commercialAll=false，
// attributionRequired=true（OGL 署名），商用停报掌舵人。
// 机构：Government Digital Service (GDS) / DSIT，data.gov.uk 现为
// National Data Library。terms-and-conditions 路径 404 如实未用。
export interface DatagovukLicenseCheck { source: 'datagovuk-packages'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDatagovukLicenseCheck(catalogSha256: string, lic: any): DatagovukLicenseCheck {
  if (!lic || lic.source !== 'datagovuk-packages' || lic.verdict !== 'checked-restricted') throw new Error('datagovuk license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('datagovuk license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('datagovuk license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Open Government Licence v3.0') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('datagovuk license name');
  if (!String(lic.institution).includes('Government Digital Service')) throw new Error('datagovuk institution');
  const urls = ['https://www.data.gov.uk/about', 'https://www.data.gov.uk/support'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('datagovuk license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('datagovuk license accepted/price');
  return lic as DatagovukLicenseCheck;
}
