// SSB 主题目录许可/机构核查校验（CMD254·liudi-real-s1m10-1225）
// 许可 checked：官方 ssb.no/en/api 明示 APIs use the license CC BY 4.0，
// commercialAll=true 仅指本源 CC BY 4.0、attributionRequired=true，
// 非已售/已验收。机构 Statistics Norway (SSB) 挪威国家统计局。
export interface SsbLicenseCheck { source: 'ssb-subjects'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSsbLicenseCheck(catalogSha256: string, lic: any): SsbLicenseCheck {
  if (!lic || lic.source !== 'ssb-subjects' || lic.verdict !== 'checked') throw new Error('ssb license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ssb license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('ssb license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('CC BY 4.0')) throw new Error('ssb license name');
  if (!String(lic.institution).includes('Statistics Norway') || !String(lic.institution).includes('SSB')) throw new Error('ssb institution');
  const urls = ['https://www.ssb.no/en/api', 'https://www.ssb.no/en/omssb/ssbs-virksomhet'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ssb license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ssb license accepted/price');
  return lic as SsbLicenseCheck;
}
