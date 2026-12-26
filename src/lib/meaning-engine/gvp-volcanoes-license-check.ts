// GVP 全新世火山目录许可/机构核查校验（CMD254·liudi-real-s1m14-1225）
// 许可 checked-restricted：官方 Terms of Use for GVP Content
// （Updated 4 December 2026，爬取副本实读）明示除另有标注外
// GVP 网站内容以 CC0 公共领域奉献提供、数据库内容含经
// website/downloads/APIs 提供者，CC0 不需署名但请求承认 GVP
// 来源并链接、数据库引用口径在 Database Information 页；
// 但本席直抓官方许可页 HTTP403 未绕，且条文带
// except-where-otherwise-indicated 与第三方权利保留，
// 故不假设 blanket 商用再分发：commercialAll=false 商用
// 停报掌舵人，attributionRequired=true（按请求承认来源）。
// 机构 Smithsonian Institution Global Volcanism Program (GVP)。
// 第二证据 WFS GetCapabilities HTTP200 Fees=NONE
// AccessConstraints=NONE（仅访问约束口径，非许可授予）。
export interface GvpLicenseCheck { source: 'gvp-volcanoes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGvpLicenseCheck(catalogSha256: string, lic: any): GvpLicenseCheck {
  if (!lic || lic.source !== 'gvp-volcanoes' || lic.verdict !== 'checked-restricted') throw new Error('gvp license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('gvp license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('gvp license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('CC0') || !String(lic.license).includes('403') || !String(lic.license).includes('no blanket')) throw new Error('gvp license name');
  if (!String(lic.institution).includes('Smithsonian Institution') || !String(lic.institution).includes('Global Volcanism Program')) throw new Error('gvp institution');
  const urls = ['https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=1.0.0&request=GetCapabilities'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('gvp license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('gvp license accepted/price');
  return lic as GvpLicenseCheck;
}
