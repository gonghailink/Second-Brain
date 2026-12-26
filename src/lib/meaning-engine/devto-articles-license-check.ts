// DEV.to 开发者文章目录许可/机构核查校验（CMD254·liudi-real-s6k31-1225）
// 许可 checked-restricted：官方 DEV Community Terms 明示材料受
// 版权/商标法保护，仅许可临时下载一份作个人、非商用临时查看，
// 不得修改或复制材料、不得用于任何商用目的或公开陈列。未见
// 文章元数据 blanket 商用再分发许可，故不假设 blanket 商用：
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 DEV Community (dev.to)，建于 Forem 开源软件（官方页实读）。
export interface DevToArticlesLicenseCheck { source: 'devto-articles'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDevToArticlesLicenseCheck(catalogSha256: string, lic: any): DevToArticlesLicenseCheck {
  if (!lic || lic.source !== 'devto-articles' || lic.verdict !== 'checked-restricted') throw new Error('devto-articles license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('devto-articles license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('devto-articles license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('non-commercial transitory viewing only') || !String(lic.license).includes('may not modify or copy') || !String(lic.license).includes('no blanket')) throw new Error('devto-articles license name');
  if (!String(lic.institution).includes('DEV Community') || !String(lic.institution).includes('Forem')) throw new Error('devto-articles institution');
  const urls = ['https://dev.to/terms', 'https://dev.to/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('devto-articles license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('devto-articles license accepted/price');
  return lic as DevToArticlesLicenseCheck;
}
