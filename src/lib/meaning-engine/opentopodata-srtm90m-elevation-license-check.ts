// OpenTopoData 高程许可/机构核查校验（CMD254·liudi-real-s1m43-1225）
// 许可 checked-restricted：官方站提供免费公共 API
// （限 100 坐标/请求、1 次/秒、1000 次/日）与付费托管，
// 但未明示高程数据 blanket 许可或商用再分发；
// SRTM 90m 数据集由 USGS 托管（官方数据集页明示），
// USGS SRTM 页 HTTP403 未绕、GitHub LICENSE HTTP404。
// commercialAll=false、attributionRequired=true（保守），
// 商用停报掌舵人。机构 Open Topo Data
// （ajnisbet/opentopodata，维护者托管免费公共 API）。
export interface OpentopodataSrtm90mElevationLicenseCheck { source: 'opentopodata-srtm90m-elevation'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpentopodataSrtm90mElevationLicenseCheck(catalogSha256: string, lic: any): OpentopodataSrtm90mElevationLicenseCheck {
  if (!lic || lic.source !== 'opentopodata-srtm90m-elevation' || lic.verdict !== 'checked-restricted') throw new Error('opentopodata-srtm90m-elevation license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('opentopodata-srtm90m-elevation license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('opentopodata-srtm90m-elevation license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('free public API') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('HTTP403')) throw new Error('opentopodata-srtm90m-elevation license name');
  if (!String(lic.institution).includes('Open Topo Data')) throw new Error('opentopodata-srtm90m-elevation institution');
  const urls = ['https://www.opentopodata.org/', 'https://www.opentopodata.org/datasets/srtm/', 'https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('opentopodata-srtm90m-elevation license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('opentopodata-srtm90m-elevation license accepted/price');
  return lic as OpentopodataSrtm90mElevationLicenseCheck;
}
