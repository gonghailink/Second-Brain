// NOAA 许可核查校验（CMD254·liudi-real-s1ab-1225）
// tidesandcurrents.noaa.gov/disclaimers.html：政府服务器信息 public domain
// （另有标注除外），公众可自由使用；NOS 请求署名（非强制）；不得改内容
// 冒充官方材料。commercialAll=true 仅指本源许可。机构全称同页明示
// Center for Operational Oceanographic Products and Services (CO-OPS)。
export interface NoaaLicenseCheck { source: 'noaa-tides'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNoaaLicenseCheck(catalogSha256: string, lic: any): NoaaLicenseCheck {
  if (!lic || lic.source !== 'noaa-tides' || lic.verdict !== 'checked') throw new Error('noaa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('noaa license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('noaa license commercial/attribution');
  if (!String(lic.license).includes('public domain')) throw new Error('noaa license name');
  if (!String(lic.institution).includes('Center for Operational Oceanographic Products and Services (CO-OPS)')) throw new Error('noaa institution');
  const urls = ['https://tidesandcurrents.noaa.gov/disclaimers.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('noaa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('noaa license accepted/price');
  return lic as NoaaLicenseCheck;
}
