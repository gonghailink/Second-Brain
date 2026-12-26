// UNHCR 难民人口许可/机构核查校验（CMD254·liudi-real-s1m2-1225）
// 许可 checked：Refugee Data Portal 条款页明示数据集 CC BY 4.0，
// 须 attribution 署名 UNHCR 并注明改动；补充条款禁暗示背书、
// 名称徽标不授权、第三方数据集例外另行治理。commercialAll=true
// 仅指本源 CC BY 口径，attributionRequired=true。
// 机构：UNHCR, the UN Refugee Agency。unhcr.org 主站 403 未绕，
// 条款经 refugeedata.unhcr.org 官方页实抓核。
export interface UnhcrLicenseCheck { source: 'unhcr-population'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUnhcrLicenseCheck(catalogSha256: string, lic: any): UnhcrLicenseCheck {
  if (!lic || lic.source !== 'unhcr-population' || lic.verdict !== 'checked') throw new Error('unhcr license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('unhcr license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('unhcr license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0') || !String(lic.license).includes('attribution required') || !String(lic.license).includes('no endorsement')) throw new Error('unhcr license name');
  if (!String(lic.institution).includes('UNHCR') || !String(lic.institution).includes('UN Refugee Agency')) throw new Error('unhcr institution');
  const urls = ['https://refugeedata.unhcr.org/en/terms-and-conditions-of-use', 'https://api.unhcr.org/docs/refugee-statistics.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('unhcr license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('unhcr license accepted/price');
  return lic as UnhcrLicenseCheck;
}
