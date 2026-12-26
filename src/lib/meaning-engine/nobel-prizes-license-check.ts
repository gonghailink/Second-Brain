// Nobel Prize 许可/机构核查校验（CMD254·liudi-real-s2f9-1225）
// 许可 checked：官方 API 使用条款载 Services are free to use
// according to the Creative Commons Zero (CC0) license，条款
// 冲突时以条款为准；商标受限（不得用 Nobel Prize Outreach
// 名称/logo 或暗示背书），署名仅鼓励 cite 非强制。故
// commercialAll=true 仅限 api/data.nobelprize.org Services
// 数据口径、attributionRequired=false。机构：Nobel Prize
// Outreach（条款权利保留/版权页佐证）。
export interface NobelPrizesLicenseCheck { source: 'nobel-prizes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNobelPrizesLicenseCheck(catalogSha256: string, lic: any): NobelPrizesLicenseCheck {
  if (!lic || lic.source !== 'nobel-prizes' || lic.verdict !== 'checked') throw new Error('nobel-prizes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nobel-prizes license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('nobel-prizes license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Zero (CC0)') || !String(lic.license).includes('trademark') || !String(lic.license).includes('encouraged to cite')) throw new Error('nobel-prizes license name');
  if (!String(lic.institution).includes('Nobel Prize Outreach')) throw new Error('nobel-prizes institution');
  const urls = ['https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/', 'https://www.nobelprize.org/about/developer-zone-2/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nobel-prizes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nobel-prizes license accepted/price');
  return lic as NobelPrizesLicenseCheck;
}
