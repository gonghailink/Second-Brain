// WoRMS 许可/机构核查校验（CMD254·liudi-real-s3d4-1225）
// 许可 checked-restricted：WoRMS Terms of use 载页面文本
// open-access under CC-BY、unrestricted use provided cited
// as requested（个别页另有声明除外）；图片默认
// CC BY-NC-SA；re-distribution of the entire database
// not permitted unless prior written agreement。故
// commercialAll=false（非无条件一揽子）、
// attributionRequired=true，整库再分发/商用停报掌舵人。
// 机构：World Register of Marine Species (WoRMS) at
// Flanders Marine Institute (VLIZ)（about.php 佐证；
// impressum/terms/webservice 探针 503 如实记录未绕）。
export interface WormsAphiaRecordsLicenseCheck { source: 'worms-aphia-records'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWormsAphiaRecordsLicenseCheck(catalogSha256: string, lic: any): WormsAphiaRecordsLicenseCheck {
  if (!lic || lic.source !== 'worms-aphia-records' || lic.verdict !== 'checked-restricted') throw new Error('worms-aphia-records license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('worms-aphia-records license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('worms-aphia-records license commercial/attribution');
  if (!String(lic.license).includes('CC-BY') || !String(lic.license).includes('entire database is not permitted') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('worms-aphia-records license name');
  if (!String(lic.institution).includes('WoRMS') || !String(lic.institution).includes('VLIZ')) throw new Error('worms-aphia-records institution');
  const urls = ['https://www.marinespecies.org/about.php'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('worms-aphia-records license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('worms-aphia-records license accepted/price');
  return lic as WormsAphiaRecordsLicenseCheck;
}
