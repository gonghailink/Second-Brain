// WordPress.org 插件目录许可/机构核查校验（CMD254·liudi-real-s3k22-1225）
// 许可 checked-restricted：官方 Detailed Plugin Guidelines 明示
// 插件目录托管的一切 code/data/images 须遵守 GPL 或 GPL 兼容
// 许可，GPLv2 or later 强烈推荐（copyleft+署名/通知义务）；
// 目录 API 元数据（name/slug/version/rating/activeInstalls，
// 含目录生成的 rating/activeInstalls 统计）未见无条件 blanket
// 商用再分发许可授予，故不假设商用：commercialAll=false
// 商用停报掌舵人，attributionRequired=true。
// 机构 WordPress.org 插件目录（WordPress Foundation 持
// WordPress 商标，见官方指南页；运营主体未另行垫数）。
export interface WordpressPluginsLicenseCheck { source: 'wordpress-plugins'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWordpressPluginsLicenseCheck(catalogSha256: string, lic: any): WordpressPluginsLicenseCheck {
  if (!lic || lic.source !== 'wordpress-plugins' || lic.verdict !== 'checked-restricted') throw new Error('wordpress-plugins license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('wordpress-plugins license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('wordpress-plugins license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('GPL') || !String(lic.license).includes('GPL-compatible') || !String(lic.license).includes('no blanket')) throw new Error('wordpress-plugins license name');
  if (!String(lic.institution).includes('WordPress.org') || !String(lic.institution).includes('WordPress Foundation')) throw new Error('wordpress-plugins institution');
  const urls = ['https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/', 'https://wordpress.org/plugins/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('wordpress-plugins license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('wordpress-plugins license accepted/price');
  return lic as WordpressPluginsLicenseCheck;
}
