// Jolpica F1 车手许可/机构核查校验（CMD254·liudi-real-s1e9-1225）
// 许可 checked-restricted：官方 Terms of Use 载 API freely
// available for non-commercial use，数据 CC BY-NC-SA 4.0，
// 商用须联系 admin@jolpi.ca，未经书面同意+商用许可转售严格
// 禁止，故 commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构：Jolpica F1 开源 Ergast 兼容 API，
// 由一小群志愿者维护（官方 README/TERMS 核查）。
export interface JolpicaLicenseCheck { source: 'jolpica-f1-drivers'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateJolpicaLicenseCheck(catalogSha256: string, lic: any): JolpicaLicenseCheck {
  if (!lic || lic.source !== 'jolpica-f1-drivers' || lic.verdict !== 'checked-restricted') throw new Error('jolpica-f1-drivers license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('jolpica-f1-drivers license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('jolpica-f1-drivers license commercial/attribution');
  if (!String(lic.license).includes('non-commercial use') || !String(lic.license).includes('CC BY-NC-SA 4.0') || !String(lic.license).includes('strictly prohibited') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('jolpica-f1-drivers license name');
  if (!String(lic.institution).includes('Jolpica F1') || !String(lic.institution).includes('volunteers') || !String(lic.institution).includes('Ergast-compatible')) throw new Error('jolpica-f1-drivers institution');
  const urls = ['https://raw.githubusercontent.com/jolpica/jolpica-f1/main/README.md', 'https://raw.githubusercontent.com/jolpica/jolpica-f1/main/TERMS.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('jolpica-f1-drivers license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('jolpica-f1-drivers license accepted/price');
  return lic as JolpicaLicenseCheck;
}
