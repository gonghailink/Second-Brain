// bioRxiv 预印本许可/机构核查校验（CMD254·liudi-real-s1j2-1225）
// 许可 checked-restricted：官网 Terms of distribution 明示
// 版权归作者、逐篇自选 CC BY/CC BY-NC/CC BY-ND/
// CC BY-NC-ND/CC0/no reuse；样本三篇 cc_by/cc_by_nc/cc_no
// 不一，cc_by_nc 禁商用、cc_no 未经许可不得再利用，
// 无一揽子商用再分发声明。故 commercialAll=false、
// attributionRequired=true（CC BY/BY-NC 须署名），商用停报掌舵人。
// 机构：bioRxiv operated by openRxiv (non-profit)。
// about-biorxiv/FAQ 直抓 HTTP429 限流留痕不绕，
// 以 submit-a-manuscript 官网页 + api 文档页为据。
export interface BiorxivPreprintsLicenseCheck { source: 'biorxiv-preprints'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateBiorxivPreprintsLicenseCheck(catalogSha256: string, lic: any): BiorxivPreprintsLicenseCheck {
  if (!lic || lic.source !== 'biorxiv-preprints' || lic.verdict !== 'checked-restricted') throw new Error('biorxiv-preprints license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('biorxiv-preprints license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('biorxiv-preprints license commercial/attribution');
  if (!String(lic.license).includes('Terms of distribution') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('biorxiv-preprints license name');
  if (!String(lic.institution).includes('openRxiv')) throw new Error('biorxiv-preprints institution');
  const urls = ['https://www.biorxiv.org/submit-a-manuscript', 'https://api.biorxiv.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('biorxiv-preprints license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('biorxiv-preprints license accepted/price');
  return lic as BiorxivPreprintsLicenseCheck;
}
