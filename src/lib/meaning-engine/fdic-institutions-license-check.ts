// FDIC 许可/机构核查校验（CMD254·liudi-real-s3bm-1225）
// 许可 checked-restricted：官方 BankFind Suite API 文档明示
// 开发者可访问 FDIC publicly available bank data 并构建应用、
// API key 目前不要求；所抓官方页未见 public-domain、一揽子
// 商用再分发或署名义务声明（fdic.gov terms/about 探针
// HTTP403 如实登记未绕过）。commercialAll=false，
// attributionRequired=false（未见署名义务声明），商用停报
// 掌舵人，不冒充已售卖/已验收。
// 机构 Federal Deposit Insurance Corporation (FDIC)
// BankFind Suite（官方 API 文档题名 FDIC: BankFind Suite -
// API Documentation）。
export interface FdicLicenseCheck { source: 'fdic-institutions'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFdicLicenseCheck(catalogSha256: string, lic: any): FdicLicenseCheck {
  if (!lic || lic.source !== 'fdic-institutions' || lic.verdict !== 'checked-restricted') throw new Error('fdic license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('fdic license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('fdic license commercial/attribution');
  if (!String(lic.license).includes('publicly available bank data') || !String(lic.license).includes('commercial use not assumed')) throw new Error('fdic license name');
  if (!String(lic.institution).includes('Federal Deposit Insurance Corporation') || !String(lic.institution).includes('BankFind Suite')) throw new Error('fdic institution');
  const urls = ['https://api.fdic.gov/banks/docs'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('fdic license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('fdic license accepted/price');
  return lic as FdicLicenseCheck;
}
