// UN Comtrade 贸易预览 许可/机构核查校验（CMD254·liudi-real-s2m50-1225）
// 许可 checked-restricted：联合国 Terms of Use 只许个人
// 非商用下载复制，无转售/再分发/衍生权利；Comtrade
// API 文档明示 public preview 无 key（至多 500 行）、
// 其余 API 需 subscription key，但无 blanket 商用
// 再分发许可。commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构 United Nations Statistics Division (UNSD), DESA。
export interface UnComtradePreviewLicenseCheck { source: 'un-comtrade-preview'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUnComtradePreviewLicenseCheck(catalogSha256: string, lic: any): UnComtradePreviewLicenseCheck {
  if (!lic || lic.source !== 'un-comtrade-preview' || lic.verdict !== 'checked-restricted') throw new Error('un-comtrade-preview license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('un-comtrade-preview license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('un-comtrade-preview license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('personal non-commercial') || !String(lic.license).includes('no blanket')) throw new Error('un-comtrade-preview license name');
  if (!String(lic.institution).includes('United Nations Statistics Division')) throw new Error('un-comtrade-preview institution');
  const urls = ['https://comtradeplus.un.org/', 'https://comtradeplus.un.org/en/api-docs', 'https://www.un.org/en/about-us/terms-of-use'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('un-comtrade-preview license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('un-comtrade-preview license accepted/price');
  return lic as UnComtradePreviewLicenseCheck;
}
