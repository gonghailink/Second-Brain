// ROR 许可/机构核查校验（CMD254·liudi-real-s6bp-1225）
// 许可 checked：官方文档明示全部 ROR IDs 与元数据按 CC0 1.0
// Universal Public Domain Dedication 提供，数据自由开放无限制；
// commercialAll=true 仅 ROR IDs/元数据范围，GeoNames 位置数据为
// CC BY 4.0 不在内，attributionRequired=false（CC0 无署名义务），
// 不冒充已售卖/已验收。机构：ROR 为 California Digital Library、
// Crossref 与 DataCite 协作运营的倡议，非独立法人。诚实留痕：
// ror.org/about 直抓 HTTP429 未绕过，改用官方文档与 DataCite 支持页。
export interface RorLicenseCheck { source: 'ror-organizations'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateRorLicenseCheck(catalogSha256: string, lic: any): RorLicenseCheck {
  if (!lic || lic.source !== 'ror-organizations' || lic.verdict !== 'checked') throw new Error('ror license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ror license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('ror license commercial/attribution');
  if (!String(lic.license).includes('CC0') || !String(lic.license).includes('ROR IDs and metadata')) throw new Error('ror license name');
  if (!String(lic.institution).includes('California Digital Library') || !String(lic.institution).includes('Crossref') || !String(lic.institution).includes('DataCite')) throw new Error('ror institution');
  const urls = ['https://ror.readme.io/docs/data-dump', 'https://support.datacite.org/docs/what-is-the-research-organization-registry-ror'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ror license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ror license accepted/price');
  return lic as RorLicenseCheck;
}
