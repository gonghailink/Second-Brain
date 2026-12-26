// FBI Wanted 名单 许可/机构核查校验（CMD254·liudi-real-s6k70-1225）
// 许可 checked-restricted：官方 FBI 隐私政策称 Bureau
// 提供的信息为公共信息、可分发或复制，但受 18 USC
// 701/709 限制（禁未经授权使用 FBI 徽章及
// Federal Bureau of Investigation/FBI 字样暗示背书）；
// api.fbi.gov openapi.json 无许可字段，fbi.gov 政策页
// HTTP403 机器人检查未绕行；通缉名单个人数据敏感，
// 无 blanket 商用再分发许可。
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人。机构 Federal Bureau of
// Investigation (FBI)，美国司法部。
export interface FbiWantedLicenseCheck { source: 'fbi-wanted'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFbiWantedLicenseCheck(catalogSha256: string, lic: any): FbiWantedLicenseCheck {
  if (!lic || lic.source !== 'fbi-wanted' || lic.verdict !== 'checked-restricted') throw new Error('fbi-wanted license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('fbi-wanted license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('fbi-wanted license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('18 USC 701') || !String(lic.license).includes('no blanket')) throw new Error('fbi-wanted license name');
  if (!String(lic.institution).includes('Federal Bureau of Investigation')) throw new Error('fbi-wanted institution');
  const urls = ['https://api.fbi.gov/docs', 'https://api.fbi.gov/openapi.json', 'https://www.fbi.gov/policies'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('fbi-wanted license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('fbi-wanted license accepted/price');
  return lic as FbiWantedLicenseCheck;
}
