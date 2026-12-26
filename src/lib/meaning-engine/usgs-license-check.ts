// USGS 许可核（CMD252·liudi-real-s3i-1225）：官方版权页 403、ComCat 页无许可声明，
// 许可维诚实 pending，不猜 public domain，commercialAll=false。
export interface UsgsLicenseDoc { source: 'usgs-earthquake'; kind: 'usgs-license-check'; cmd: 'CMD20261225252';
  catalogSha256: string; checkedAt: string; evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
  fallbackUrl: string; fallbackHttpStatus: number; fallbackBytes: number; fallbackSha256: string;
  licenseStatementFound: boolean; commercialAll: false; verdict: string; note: string; accepted: false; price: null; }
export function validateUsgsLicenseDoc(d: UsgsLicenseDoc, catalogSha256: string): void {
  if (d.catalogSha256 !== catalogSha256) throw new Error('usgs license catalog sha mismatch');
  if (d.commercialAll !== false || d.licenseStatementFound !== false) throw new Error('usgs license must stay pending');
  if (!/^[0-9a-f]{64}$/.test(d.sha256) || !/^[0-9a-f]{64}$/.test(d.fallbackSha256)) throw new Error('usgs license sha invalid');
}
