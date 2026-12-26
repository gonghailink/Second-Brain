// HAL 法国开放研究档案检索许可/机构核查校验（CMD254·liudi-real-s3c2-1225）
// 许可 checked-restricted：HAL 法律文档载 Creative Commons 许可由
// 存放者逐件选择、复用条件逐存放文件适用、收割/数据使用条件明示；
// 无一揽子商用再分发，commercialAll=false，attributionRequired=true，
// 商用停报掌舵人。机构：HAL 由 CCSD（Centre pour la communication
// scientifique directe）运营（HAL 文档站核，hal.science/about 与
// mentions-legales 探针 404 如实登记未绕）。
export interface HalLicenseCheck { source: 'hal-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHalLicenseCheck(catalogSha256: string, lic: any): HalLicenseCheck {
  if (!lic || lic.source !== 'hal-search' || lic.verdict !== 'checked-restricted') throw new Error('hal-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hal-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('hal-search license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons') || !String(lic.license).includes('per deposited') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('hal-search license name');
  if (!String(lic.institution).includes('CCSD') || !String(lic.institution).includes('Centre pour la communication scientifique directe')) throw new Error('hal-search institution');
  const urls = ['https://doc.archives-ouvertes.fr/questions-juridiques/', 'https://doc.archives-ouvertes.fr/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hal-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hal-search license accepted/price');
  return lic as HalLicenseCheck;
}
