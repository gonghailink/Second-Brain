// CISA KEV 许可/机构核查校验（CMD254·liudi-real-s6c5-1225）
// 许可 checked-restricted：官方 KEV 目录页+隐私政策页已抓，未见
// public-domain 或一揽子商用再分发声明，不假设。commercialAll=false，
// attributionRequired=false（未见署名义务声明），商用停报掌舵人。
// 机构：Cybersecurity and Infrastructure Security Agency (CISA)，
// U.S. Department of Homeland Security。
export interface CisaKevLicenseCheck { source: 'cisa-kev'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCisaKevLicenseCheck(catalogSha256: string, lic: any): CisaKevLicenseCheck {
  if (!lic || lic.source !== 'cisa-kev' || lic.verdict !== 'checked-restricted') throw new Error('cisa-kev license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cisa-kev license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('cisa-kev license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('cisa-kev license name');
  if (!String(lic.institution).includes('Cybersecurity and Infrastructure Security Agency')) throw new Error('cisa-kev institution');
  const urls = ['https://www.cisa.gov/known-exploited-vulnerabilities-catalog', 'https://www.cisa.gov/privacy-policy'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cisa-kev license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cisa-kev license accepted/price');
  return lic as CisaKevLicenseCheck;
}
