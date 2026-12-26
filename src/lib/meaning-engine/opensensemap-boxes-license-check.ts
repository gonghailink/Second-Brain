// openSenseMap 传感站许可/机构核查校验（CMD254·liudi-real-s2m42-1225）
// 许可 checked-restricted：官方条款页（Terms of Service）
// 明示 Devices 与传感数据创建时自动以 PDDL 许可、
// 公众自由使用（分享/创建/改编）；但官方 about 页又称
// "Data published as ODbL"（署名+相同方式共享），两处口径
// 冲突未清，不假设 blanket 商用再分发。
// commercialAll=false、attributionRequired=true（保守），
// 商用停报掌舵人。机构 openSenseLab gGmbH
// （条款+imprint 官方页实读：openSenseMap 为其项目、
// 运营方/合同方）。
export interface OpensensemapBoxesLicenseCheck { source: 'opensensemap-boxes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpensensemapBoxesLicenseCheck(catalogSha256: string, lic: any): OpensensemapBoxesLicenseCheck {
  if (!lic || lic.source !== 'opensensemap-boxes' || lic.verdict !== 'checked-restricted') throw new Error('opensensemap-boxes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('opensensemap-boxes license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('opensensemap-boxes license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('PDDL') || !String(lic.license).includes('Data published as ODbL') || !String(lic.license).includes('conflict')) throw new Error('opensensemap-boxes license name');
  if (!String(lic.institution).includes('openSenseLab gGmbH')) throw new Error('opensensemap-boxes institution');
  const urls = ['https://opensensemap.org/terms', 'https://opensensemap.org/about', 'https://opensensemap.org/imprint'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('opensensemap-boxes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('opensensemap-boxes license accepted/price');
  return lic as OpensensemapBoxesLicenseCheck;
}
