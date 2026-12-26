// CERN Open Data 记录目录许可/机构核查校验（CMD254·liudi-real-s2c4-1225）
// 许可 checked-restricted：官方 Terms of Use 明示门户全部元数据
// 与数据集以 CC0 waiver 提供；其他内容（如软件包通常 GPL）循
// 各自适用许可条件。样本含 Software 记录，无一揽子商用再
// 分发，commercialAll=false，CC0 无署名义务
// attributionRequired=false，商用停报掌舵人。
// 机构：CERN Open Data Portal 由 CERN 提供（Terms/About 核）。
export interface CernOpendataLicenseCheck { source: 'cern-opendata-records'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCernOpendataLicenseCheck(catalogSha256: string, lic: any): CernOpendataLicenseCheck {
  if (!lic || lic.source !== 'cern-opendata-records' || lic.verdict !== 'checked-restricted') throw new Error('cern-opendata license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cern-opendata license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('cern-opendata license commercial/attribution');
  if (!String(lic.license).includes('CC0 waiver') || !String(lic.license).includes('metadata and datasets') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('cern-opendata license name');
  if (!String(lic.institution).includes('CERN') || !String(lic.institution).includes('CERN Open Data Portal')) throw new Error('cern-opendata institution');
  const urls = ['https://opendata.cern.ch/docs/terms-of-use', 'https://opendata.cern.ch/docs/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cern-opendata license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cern-opendata license accepted/price');
  return lic as CernOpendataLicenseCheck;
}
