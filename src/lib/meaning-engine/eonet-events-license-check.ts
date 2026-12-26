// NASA EONET 自然事件许可/机构核查校验（CMD254·liudi-real-s6k23-1225）
// 许可 checked-restricted：官方 EONET docs v3 与首页明示
// open-source API 提供 curated near real-time natural event
// metadata，但未给事件元数据 blanket 再分发许可；事件聚合
// 第三方源（样本 JTWC/IRWIN），其权利未见 NASA 页面授予；
// NASA images/media 页非元数据 blanket 授予。故不假设商用
// 再分发：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。机构 NASA EONET（GSFC）。
export interface EonetLicenseCheck { source: 'eonet-events'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEonetLicenseCheck(catalogSha256: string, lic: any): EonetLicenseCheck {
  if (!lic || lic.source !== 'eonet-events' || lic.verdict !== 'checked-restricted') throw new Error('eonet license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('eonet license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('eonet license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('third-party')) throw new Error('eonet license name');
  if (!String(lic.institution).includes('National Aeronautics and Space Administration') || !String(lic.institution).includes('EONET')) throw new Error('eonet institution');
  const urls = ['https://eonet.gsfc.nasa.gov/docs/v3', 'https://eonet.gsfc.nasa.gov/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('eonet license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('eonet license accepted/price');
  return lic as EonetLicenseCheck;
}
