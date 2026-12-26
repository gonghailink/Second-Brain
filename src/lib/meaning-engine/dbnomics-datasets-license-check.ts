// DBnomics 许可/机构核查校验（CMD254·liudi-real-s1bt-1225）
// 许可 checked：官方 About 页 Legal Terms 明示 DBnomics 分发数据
// 受与原始 source provider 相同的 license 与 terms of use 约束，
// DBnomics 聚合数据集按 Open Database License (ODbL) 分发；
// commercialAll=false（逐数据集 provider 条款为准、ODbL share-alike
// 须署名，无一揽子商用再分发权），attributionRequired=true，
// 商用逐 provider 核停报掌舵人，不冒充已售卖/已验收。
// 机构 CEPREMAP，官方 About 页载明 DBnomics copyright
// 2015–2026 CEPREMAP。
export interface DbnomicsLicenseCheck { source: 'dbnomics-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDbnomicsLicenseCheck(catalogSha256: string, lic: any): DbnomicsLicenseCheck {
  if (!lic || lic.source !== 'dbnomics-datasets' || lic.verdict !== 'checked') throw new Error('dbnomics license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('dbnomics license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('dbnomics license commercial/attribution');
  if (!String(lic.license).includes('original source provider') || !String(lic.license).includes('ODbL')) throw new Error('dbnomics license name');
  if (!String(lic.institution).includes('CEPREMAP')) throw new Error('dbnomics institution');
  const urls = ['https://db.nomics.world/about', 'https://db.nomics.world/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('dbnomics license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('dbnomics license accepted/price');
  return lic as DbnomicsLicenseCheck;
}
