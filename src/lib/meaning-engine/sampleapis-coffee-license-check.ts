// SampleAPIs 咖啡目录 许可/机构核查校验（CMD254·liudi-real-s2m61-1225）
// 许可 checked-restricted：仓软件 MIT License
// （须保留版权/许可声明），但 README Disclaimers
// 明示站上数据仅供教育用途、非 SampleAPIs.com
// 所有，数据定期重置，服务 as-is 可变更或停服、
// 制作者不担责；无 blanket 商用数据再分发许可。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 Jeremy "Jermbo" Lawson
// 的 SampleAPIs 项目（github.com/jermbo/SampleAPIs）。
export interface SampleapisCoffeeLicenseCheck { source: 'sampleapis-coffee'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSampleapisCoffeeLicenseCheck(catalogSha256: string, lic: any): SampleapisCoffeeLicenseCheck {
  if (!lic || lic.source !== 'sampleapis-coffee' || lic.verdict !== 'checked-restricted') throw new Error('sampleapis-coffee license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('sampleapis-coffee license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('sampleapis-coffee license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('educational purposes only') || !String(lic.license).includes('no blanket')) throw new Error('sampleapis-coffee license name');
  if (!String(lic.institution).includes('Jermbo')) throw new Error('sampleapis-coffee institution');
  const urls = ['https://raw.githubusercontent.com/jermbo/SampleAPIs/main/README.md', 'https://raw.githubusercontent.com/jermbo/SampleAPIs/main/LICENSE', 'https://api.sampleapis.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('sampleapis-coffee license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('sampleapis-coffee license accepted/price');
  return lic as SampleapisCoffeeLicenseCheck;
}
