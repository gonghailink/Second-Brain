// Stack Exchange 站点目录 许可/机构核查校验（CMD254·liudi-real-s2m54-1225）
// 许可 checked-restricted：公开用户贡献 CC BY-SA
// （按贡献日期 2.5/3.0/4.0）须署名；Public Network
// Terms 禁 API 之外下载/复制/存储公开内容作个人
// 非商用以外用途（无事先书面许可）；站点目录
// 元数据无 blanket 商用再分发许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Stack Exchange Inc。
export interface StackExchangeSitesLicenseCheck { source: 'stackexchange-sites'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateStackExchangeSitesLicenseCheck(catalogSha256: string, lic: any): StackExchangeSitesLicenseCheck {
  if (!lic || lic.source !== 'stackexchange-sites' || lic.verdict !== 'checked-restricted') throw new Error('stackexchange-sites license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('stackexchange-sites license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('stackexchange-sites license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('CC BY-SA') || !String(lic.license).includes('no blanket')) throw new Error('stackexchange-sites license name');
  if (!String(lic.institution).includes('Stack Exchange Inc')) throw new Error('stackexchange-sites institution');
  const urls = ['https://api.stackexchange.com/docs', 'https://stackoverflow.com/legal/terms-of-service', 'https://stackoverflow.com/help/licensing'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('stackexchange-sites license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('stackexchange-sites license accepted/price');
  return lic as StackExchangeSitesLicenseCheck;
}
