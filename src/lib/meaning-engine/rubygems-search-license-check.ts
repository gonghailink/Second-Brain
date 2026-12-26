// RubyGems 包搜索许可/机构核查校验（CMD254·liudi-real-s3k6-1225）
// 许可 checked-restricted：Terms of Service（2025-06-25 更新）
// 未给 API 元数据 blanket 开放/再分发许可；User Content 权利
// 归提供者、许可仅授予 Provider；逐 gem 自有许可（样本 MIT，
// 须保留声明）。commercialAll=false 商用再分发停报掌舵人，
// attributionRequired=true（来源+逐 gem 声明保守口径）。
// 机构：Terms 明示 Ruby Central, Inc. 运营，页脚 Operated by
// Ruby Alliance，两口径并记不垫数。
export interface RubyGemsLicenseCheck { source: 'rubygems-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateRubyGemsLicenseCheck(catalogSha256: string, lic: any): RubyGemsLicenseCheck {
  if (!lic || lic.source !== 'rubygems-search' || lic.verdict !== 'checked-restricted') throw new Error('rubygems license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('rubygems license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('rubygems license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('each gem')) throw new Error('rubygems license name');
  if (!String(lic.institution).includes('Ruby Central') || !String(lic.institution).includes('Ruby Alliance')) throw new Error('rubygems institution');
  const urls = ['https://rubygems.org/policies/terms-of-service', 'https://rubygems.org/policies'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('rubygems license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('rubygems license accepted/price');
  return lic as RubyGemsLicenseCheck;
}
