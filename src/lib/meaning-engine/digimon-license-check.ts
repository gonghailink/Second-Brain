// Digimon 数码兽目录 许可/机构核查校验（CMD254·liudi-real-s2m69-1225）
// 许可 checked-restricted：主页明示 Shadow Smith 的
// simple API project、图片源 Digimon Wiki，但未给
// 数据许可/再分发授权；Digimon 名称/图片权利归
// 权利方，无 blanket 商用再分发许可，不作商用假设。
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人。机构 Shadow Smith（shadowsmith.com，
// 非 Bandai 官方）。
export interface DigimonLicenseCheck { source: 'digimon'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDigimonLicenseCheck(catalogSha256: string, lic: any): DigimonLicenseCheck {
  if (!lic || lic.source !== 'digimon' || lic.verdict !== 'checked-restricted') throw new Error('digimon license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('digimon license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('digimon license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Shadow Smith') || !String(lic.license).includes('no blanket')) throw new Error('digimon license name');
  if (!String(lic.institution).includes('Shadow Smith')) throw new Error('digimon institution');
  const urls = ['https://digimon-api.vercel.app/', 'https://shadowsmith.com', 'https://digimon-api.vercel.app/playground.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('digimon license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('digimon license accepted/price');
  return lic as DigimonLicenseCheck;
}
