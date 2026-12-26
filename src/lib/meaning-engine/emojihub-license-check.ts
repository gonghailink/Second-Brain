// EmojiHub 表情目录 许可/机构核查校验（CMD254·liudi-real-s1m63-1225）
// 许可 checked-restricted：GitHub 仓元数据声明
// MIT License（须保留版权/许可声明），README
// 文档 emojihub.yurace.pro/api/all 共 1791 对象，
// 但 master 分支无 LICENSE 文件、托管 API 数据集
// 无单独 blanket 商用再分发许可；不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 cheatsnake 的 EmojiHub
// 项目（github.com/cheatsnake/emojihub）。
export interface EmojihubLicenseCheck { source: 'emojihub'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEmojihubLicenseCheck(catalogSha256: string, lic: any): EmojihubLicenseCheck {
  if (!lic || lic.source !== 'emojihub' || lic.verdict !== 'checked-restricted') throw new Error('emojihub license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('emojihub license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('emojihub license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MIT License') || !String(lic.license).includes('no blanket')) throw new Error('emojihub license name');
  if (!String(lic.institution).includes('cheatsnake')) throw new Error('emojihub institution');
  const urls = ['https://raw.githubusercontent.com/cheatsnake/emojihub/master/README.md', 'https://github.com/cheatsnake/emojihub', 'https://api.github.com/repos/cheatsnake/emojihub'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('emojihub license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('emojihub license accepted/price');
  return lic as EmojihubLicenseCheck;
}
