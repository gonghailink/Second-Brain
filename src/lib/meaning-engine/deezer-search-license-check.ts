// Deezer 音乐检索许可/机构核查校验（CMD254·liudi-real-s2d6-1225）
// 许可 checked-restricted：Deezer 开发者条款载使用限于私人、
// 个人、非商用目的，除非与 DEEZER 另有书面明示约定；无无条件
// 商用再分发，commercialAll=false，attributionRequired=false
// （未见一揽子署名义务声明），商用停报掌舵人。
// 机构：Deezer，法国 société anonyme（RCS Paris，开发者条款核）。
export interface DeezerLicenseCheck { source: 'deezer-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDeezerLicenseCheck(catalogSha256: string, lic: any): DeezerLicenseCheck {
  if (!lic || lic.source !== 'deezer-search' || lic.verdict !== 'checked-restricted') throw new Error('deezer-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('deezer-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('deezer-search license commercial/attribution');
  if (!String(lic.license).includes('non-commercial') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('deezer-search license name');
  if (!String(lic.institution).includes('Deezer') || !String(lic.institution).includes('French')) throw new Error('deezer-search institution');
  const urls = ['https://developers.deezer.com/termsofuse', 'https://www.deezer.com/legal/cgu'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('deezer-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('deezer-search license accepted/price');
  return lic as DeezerLicenseCheck;
}
