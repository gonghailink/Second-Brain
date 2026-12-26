// MangaDex 漫画目录许可/机构核查校验（CMD254·liudi-real-s6k62-1225）
// 许可 checked-restricted：官方 API 文档 Acceptable Usage
// Policy 明示 API 公开免费仅限满足条件项目——MUST credit
// MangaDex、读章节须 credit scanlation groups 并 honor
// removal requests、CANNOT run ads or paid services、
// must not be profiting、nor sell access to anything
// provided by the MangaDex API；Limitations 页明示
// MangaDex is a non-profit service。无 blanket 商用
// 再分发许可。commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构 MangaDex（non-profit service，官方文档口径）。
export interface MangaDexMangaLicenseCheck { source: 'mangadex-manga'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMangaDexMangaLicenseCheck(catalogSha256: string, lic: any): MangaDexMangaLicenseCheck {
  if (!lic || lic.source !== 'mangadex-manga' || lic.verdict !== 'checked-restricted') throw new Error('mangadex-manga license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('mangadex-manga license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('mangadex-manga license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MUST credit MangaDex') || !String(lic.license).includes('CANNOT run ads or paid services') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('mangadex-manga license name');
  if (!String(lic.institution).includes('MangaDex') || !String(lic.institution).includes('non-profit')) throw new Error('mangadex-manga institution');
  const urls = ['https://api.mangadex.org/docs/', 'https://api.mangadex.org/docs/2-limitations/', 'https://mangadex.org'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('mangadex-manga license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('mangadex-manga license accepted/price');
  return lic as MangaDexMangaLicenseCheck;
}
