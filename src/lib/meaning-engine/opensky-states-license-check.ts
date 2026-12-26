// OpenSky 航空器状态许可/机构核查校验（CMD254·liudi-real-s6i9-1225）
// 许可 checked-restricted：仅非营利研究/教育，商用与运营使用须
// 书面许可，发表须引 Bringing up OpenSky 论文。故
// commercialAll=false、attributionRequired=true，商用停报掌舵人。
// 机构：OpenSky Network（瑞士 Burgdorf 非营利协会）。官网条款页
// 直抓 403 如实留证不绕，官方 API 文档页 200 佐证。
export interface OpenskyStatesLicenseCheck { source: 'opensky-states'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenskyStatesLicenseCheck(catalogSha256: string, lic: any): OpenskyStatesLicenseCheck {
  if (!lic || lic.source !== 'opensky-states' || lic.verdict !== 'checked-restricted') throw new Error('opensky-states license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('opensky-states license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('opensky-states license commercial/attribution');
  if (!String(lic.license).includes('non-profit research') || !String(lic.license).includes('written permission') || !String(lic.license).includes('not unconditional')) throw new Error('opensky-states license name');
  if (!String(lic.institution).includes('OpenSky Network')) throw new Error('opensky-states institution');
  const urls = ['https://opensky-network.org/about/terms-of-use', 'https://openskynetwork.github.io/opensky-api/index.html'];
  const statuses = [403, 200];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== statuses[i] || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('opensky-states license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('opensky-states license accepted/price');
  return lic as OpenskyStatesLicenseCheck;
}
