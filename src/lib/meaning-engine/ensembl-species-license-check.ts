// Ensembl 许可/机构核查校验（CMD254·liudi-real-s1bx-1225）
// 许可 checked：官方 Legal Disclaimer 明示 Ensembl 对数据访问/使用
// 不设限制、项目成员生成数据无限制可用、代码 Apache 2.0；部分
// 含入数据/软件或受第三方约束，用户须自行确认遵守。
// commercialAll=true 仅 Ensembl 生成物种清单元数据范围，
// 第三方约束数据不在内；attributionRequired=false。
// 机构：Ensembl 为 Wellcome Trust Sanger Institute 与
// European Bioinformatics Institute (EMBL-EBI) 联合项目。
export interface EnsemblLicenseCheck { source: 'ensembl-species'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEnsemblLicenseCheck(catalogSha256: string, lic: any): EnsemblLicenseCheck {
  if (!lic || lic.source !== 'ensembl-species' || lic.verdict !== 'checked') throw new Error('ensembl license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ensembl license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('ensembl license commercial/attribution');
  if (!String(lic.license).includes('no restrictions') || !String(lic.license).includes('Apache 2.0') || !String(lic.license).includes('third-party')) throw new Error('ensembl license name');
  if (!String(lic.institution).includes('Wellcome Trust Sanger Institute') || !String(lic.institution).includes('EMBL-EBI')) throw new Error('ensembl institution');
  const urls = ['https://www.ensembl.org/info/about/legal/disclaimer.html', 'https://www.ensembl.org/info/about/index.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ensembl license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ensembl license accepted/price');
  return lic as EnsemblLicenseCheck;
}
