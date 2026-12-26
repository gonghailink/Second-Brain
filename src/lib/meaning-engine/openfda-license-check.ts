// openFDA 许可核查校验（CMD254·liudi-real-s3t-1225）
// 官方 license/terms 两页：openFDA 内容公有领域 CC0 1.0，可商用再分发；
// 第三方/GMDN 标注数据除外，署名请求非强制。commercialAll=true 仅指本源许可。
export interface OpenFdaLicenseCheck { source: 'openfda-drug-enforcement'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenFdaLicenseCheck(catalogSha256: string, lic: any): OpenFdaLicenseCheck {
  if (!lic || lic.source !== 'openfda-drug-enforcement' || lic.verdict !== 'checked') throw new Error('openfda license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openfda license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('openfda license commercial/attribution');
  if (!String(lic.license).includes('CC0-1.0')) throw new Error('openfda license name');
  const urls = ['https://open.fda.gov/license/', 'https://open.fda.gov/terms/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openfda license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openfda license accepted/price');
  return lic as OpenFdaLicenseCheck;
}
