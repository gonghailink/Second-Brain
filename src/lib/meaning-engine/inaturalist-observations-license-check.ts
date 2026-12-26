// iNaturalist 许可/机构核查校验（CMD254·liudi-real-s2bc-1225）
// 许可 checked-restricted：观测内容归观察者所有、逐件许可；平台默认
// CC BY-NC（署名、非商用），观察者可改选其它 CC 或无许可（保留全部
// 权利）；本门 3 条样本 license_code=null 即无再用许可，须观察者明示
// 授权，commercialAll=false，涉商用停报掌舵人。attributionRequired=false
// 只因无许可条款附着，不构成使用许可。机构 iNaturalist（2023 起独立
// 501(c)(3) 非营利，此前加州科学院倡议、2017-2023 与国家地理联合）。
export interface INaturalistLicenseCheck { source: 'inaturalist-observations'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateINaturalistLicenseCheck(catalogSha256: string, lic: any): INaturalistLicenseCheck {
  if (!lic || lic.source !== 'inaturalist-observations' || lic.verdict !== 'checked-restricted') throw new Error('inaturalist license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('inaturalist license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('inaturalist license commercial/attribution');
  if (!String(lic.license).includes('CC BY-NC') || !String(lic.license).includes('license_code=null')) throw new Error('inaturalist license name');
  if (!String(lic.institution).includes('iNaturalist') || !String(lic.institution).includes('501(c)(3)')) throw new Error('inaturalist institution');
  const urls = ['https://help.inaturalist.org/en/support/solutions/articles/151000173511-how-do-licenses-work-on-inaturalist-should-i-change-my-licenses-', 'https://help.inaturalist.org/en/support/solutions/articles/151000175695-what-licenses-can-i-use-for-my-content-'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('inaturalist license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('inaturalist license accepted/price');
  return lic as INaturalistLicenseCheck;
}
