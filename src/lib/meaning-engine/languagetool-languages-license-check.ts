// LanguageTool 语言目录 许可/机构核查校验（CMD254·liudi-real-s1m67-1225）
// 许可 checked-restricted：核心 LGPL 2.1 or later
// （仓 README + GitHub 元数据 lgpl-2.1，须保留许可
// 声明），但托管 api.languagetool.org 语言表数据无
// 单独 blanket 商用再分发许可，不作商用假设。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 LanguageTooler GmbH
// （languagetool.org，开源核心 languagetool-org）。
export interface LanguagetoolLanguagesLicenseCheck { source: 'languagetool-languages'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateLanguagetoolLanguagesLicenseCheck(catalogSha256: string, lic: any): LanguagetoolLanguagesLicenseCheck {
  if (!lic || lic.source !== 'languagetool-languages' || lic.verdict !== 'checked-restricted') throw new Error('languagetool-languages license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('languagetool-languages license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('languagetool-languages license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('LGPL 2.1') || !String(lic.license).includes('no blanket')) throw new Error('languagetool-languages license name');
  if (!String(lic.institution).includes('LanguageTooler GmbH')) throw new Error('languagetool-languages institution');
  const urls = ['https://languagetool.org/', 'https://raw.githubusercontent.com/languagetool-org/languagetool/master/README.md', 'https://api.github.com/repos/languagetool-org/languagetool'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('languagetool-languages license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('languagetool-languages license accepted/price');
  return lic as LanguagetoolLanguagesLicenseCheck;
}
