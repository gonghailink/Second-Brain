// BLS 许可核查校验（CMD254·liudi-real-s3y-1225）
// bls.gov Linking and Copyright Information：BLS 出版物 public domain
// （此前已版权照片/插图除外），无需特定许可自由使用，请署名 BLS；
// BLS 徽标商标不使用。www.bls.gov 本席 403 留痕，同页经官方
// blsmon1.bls.gov 主机读得。commercialAll=true 仅指本源许可。
export interface BlsLicenseCheck { source: 'bls-labor'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateBlsLicenseCheck(catalogSha256: string, lic: any): BlsLicenseCheck {
  if (!lic || lic.source !== 'bls-labor' || lic.verdict !== 'checked') throw new Error('bls license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('bls license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('bls license commercial/attribution');
  if (!String(lic.license).includes('public domain')) throw new Error('bls license name');
  const urls = ['https://blsmon1.bls.gov/bls/linksite.htm'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('bls license page evidence');
  if (!Array.isArray(lic.quotes) || !lic.quotes.some((q: string) => q.includes('everything that we publish') && q.includes('public domain'))) throw new Error('bls license quote');
  if (lic.accepted !== false || lic.price !== null) throw new Error('bls license accepted/price');
  return lic as BlsLicenseCheck;
}
