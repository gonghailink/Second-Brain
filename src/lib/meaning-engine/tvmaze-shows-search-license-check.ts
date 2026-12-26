// TVmaze 电视节目检索许可/机构核查校验（CMD254·liudi-real-s6f4-1225）
// 许可 checked-restricted：官方 API 文档 Licensing 节载 use of
// the TVmaze API is licensed by CC BY-SA，数据可自由用于任何目的，
// 但须 properly credited as source 且 comply with the ShareAlike
// provision，署名以链接回 TVmaze 满足；不同许可走 Enterprise
// API 销售。故 commercialAll=false（非无条件）、
// attributionRequired=true，商用须守署名+ShareAlike、停报掌舵人。
// 机构：TVmaze.com 协作式电视数据库站，注册用户可编辑
// （官方 API 文档/Copyright Policy 核查；/licensing 探针 404
// 如实登记未绕）。
export interface TvmazeShowsLicenseCheck { source: 'tvmaze-shows-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateTvmazeShowsLicenseCheck(catalogSha256: string, lic: any): TvmazeShowsLicenseCheck {
  if (!lic || lic.source !== 'tvmaze-shows-search' || lic.verdict !== 'checked-restricted') throw new Error('tvmaze-shows-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('tvmaze-shows-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('tvmaze-shows-search license commercial/attribution');
  if (!String(lic.license).includes('CC BY-SA') || !String(lic.license).includes('properly credited') || !String(lic.license).includes('ShareAlike') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('tvmaze-shows-search license name');
  if (!String(lic.institution).includes('TVmaze.com') || !String(lic.institution).includes('collaborative')) throw new Error('tvmaze-shows-search institution');
  const urls = ['https://www.tvmaze.com/api', 'https://www.tvmaze.com/site/copyright'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('tvmaze-shows-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('tvmaze-shows-search license accepted/price');
  return lic as TvmazeShowsLicenseCheck;
}
