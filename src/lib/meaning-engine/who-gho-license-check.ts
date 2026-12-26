// WHO GHO 许可核查校验（CMD254·liudi-real-s1af-1225）
// who.int/about/policies/publishing/copyright：WHO 材料 CC BY-NC-SA 3.0 IGO
// （署名-非商用-相同方式共享）；商用须 WHO 许可，logo 须书面授权。
// commercialAll=false 单列，涉商用停报掌舵人。机构 who.int/data/gho 明示
// Global Health Observatory。
export interface WhoGhoLicenseCheck { source: 'who-gho'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWhoGhoLicenseCheck(catalogSha256: string, lic: any): WhoGhoLicenseCheck {
  if (!lic || lic.source !== 'who-gho' || lic.verdict !== 'checked-restricted') throw new Error('who-gho license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('who-gho license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('who-gho license commercial/attribution');
  if (!String(lic.license).includes('CC BY-NC-SA 3.0 IGO')) throw new Error('who-gho license name');
  if (!String(lic.institution).includes('Global Health Observatory')) throw new Error('who-gho institution');
  const urls = ['https://www.who.int/about/policies/publishing/copyright', 'https://www.who.int/data/gho'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('who-gho license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('who-gho license accepted/price');
  return lic as WhoGhoLicenseCheck;
}
