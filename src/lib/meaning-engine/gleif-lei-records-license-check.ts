// GLEIF 许可/机构核查校验（CMD254·liudi-real-s2bg-1225）
// 许可 checked：官方 Open Data 页明示 GLEIF 网站数据按 Creative Commons
// (CC0) 许可提供；LEI Data Terms of Use 明示 Access Service 数据按
// CC0 1.0 Universal 许可、免费提供，commercialAll=true 仅 LEI 数据范围，
// attributionRequired=false（CC0 无署名义务），不冒充已售卖/已验收。
// 机构 Global Legal Entity Identifier Foundation (GLEIF)，金融稳定理事会
// 依瑞士法设立的非营利基金会（Basel），运营 Global LEI System。
export interface GleifLicenseCheck { source: 'gleif-lei-records'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGleifLicenseCheck(catalogSha256: string, lic: any): GleifLicenseCheck {
  if (!lic || lic.source !== 'gleif-lei-records' || lic.verdict !== 'checked') throw new Error('gleif license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('gleif license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('gleif license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0 Universal')) throw new Error('gleif license name');
  if (!String(lic.institution).includes('Global Legal Entity Identifier Foundation (GLEIF)')) throw new Error('gleif institution');
  const urls = ['https://www.gleif.org/en/about/open-data', 'https://www.gleif.org/en/meta/lei-data-terms-of-use'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('gleif license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('gleif license accepted/price');
  return lic as GleifLicenseCheck;
}
