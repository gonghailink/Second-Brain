// CDC NCHS 死亡统计机构归属+许可核查校验（CMD254·liudi-real-s3ac-1225）
// 官方数据集元数据 data.cdc.gov/api/views/bi63-dtpu：attribution='NCHS/DVS'、
// category/Publisher='National Center for Health Statistics'、licenseId='USGOV_WORKS'
// （美国政府作品标识）、provenance='official'、Public Access Level=public。
// USAGov 定义政府作品；cdc.gov 机构材料页本席 HTTP403，CDC 自有商用授权未核，
// commercialAll=false，涉商用停报掌舵人；建议引文署名 NCHS。
export interface CdcLicenseCheck { source: 'cdc-nchs-mortality'; cmd: 'CMD20261225254'; catalogSha256: string; datasetId: 'bi63-dtpu'; attribution: 'NCHS/DVS'; publisher: 'National Center for Health Statistics'; licenseState: 'checked-us-government-work'; commercialAll: false; attributionRequired: true; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCdcLicenseCheck(catalogSha256: string, lic: any): CdcLicenseCheck {
  if (!lic || lic.source !== 'cdc-nchs-mortality' || lic.licenseState !== 'checked-us-government-work') throw new Error('cdc license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cdc license catalog sha mismatch');
  if (lic.datasetId !== 'bi63-dtpu' || lic.attribution !== 'NCHS/DVS' || lic.publisher !== 'National Center for Health Statistics') throw new Error('cdc institution attribution');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('cdc license commercial/attribution');
  if (!String(lic.license).includes('USGOV_WORKS')) throw new Error('cdc license name');
  const urls = ['https://data.cdc.gov/api/views/bi63-dtpu', 'https://www.usa.gov/government-copyright'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cdc license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cdc license accepted/price');
  return lic as CdcLicenseCheck;
}
