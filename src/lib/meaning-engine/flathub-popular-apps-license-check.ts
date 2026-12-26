// Flathub 热门应用目录 许可/机构核查校验（CMD254·liudi-real-s2m85-1225）
// 许可 checked-restricted：MetaInfo metadata_license 逐应用而定
// （非上游提供时才 FSFAP/CC0-1.0），样本字段不含该标签，
// 样本 project_license 含 Sober/Chrome 专有许可；未找到
// collection/popular 目录数据 blanket 许可（/terms 404 留痕）。
// commercialAll=false、attributionRequired=true（谨慎保留署名），
// 商用停报掌舵人，非售卖非验收。
// 机构 Flathub grassroots open source community（about 页亲读）。
export interface FlathubPopularAppsLicenseCheck { source: 'flathub-popular-apps'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; commercialNote: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFlathubPopularAppsLicenseCheck(catalogSha256: string, lic: any): FlathubPopularAppsLicenseCheck {
  if (!lic || lic.source !== 'flathub-popular-apps' || lic.verdict !== 'checked-restricted') throw new Error('flathub-popular-apps license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('flathub-popular-apps license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('flathub-popular-apps license commercial/attribution');
  if (!String(lic.license).includes('metadata_license') || !String(lic.license).includes('no blanket') || !String(lic.commercialNote).includes('commercialAll=false') || !String(lic.commercialNote).includes('not sold')) throw new Error('flathub-popular-apps license name');
  if (!String(lic.institution).includes('Flathub')) throw new Error('flathub-popular-apps institution');
  const urls = ['https://docs.flathub.org/docs/for-app-authors/metainfo-guidelines', 'https://flathub.org/about'];
  const bytes = [180944, 136392];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || p.bytes !== bytes[i] || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('flathub-popular-apps license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('flathub-popular-apps license accepted/price');
  return lic as FlathubPopularAppsLicenseCheck;
}
