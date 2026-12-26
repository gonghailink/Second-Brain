// 意义引擎 WorldBank 机构+许可补维（CMD254·liudi-real-s1u-1225）
// 官方许可页真抓:World Bank Group 公开数据,CC-BY 4.0 为 World Bank 本身出品
// 并以开放数据分发的所有数据集默认许可;country 目录为 WB 官方 API 元数据。
// commercialAll 恒 false(逐数据集标签未逐项核,不冒充无条件商用)。
export interface WorldBankInstitutionLicenseDoc {
  source: 'worldbank'; kind: 'worldbank-institution-license'; cmd: 'CMD20261225254';
  catalogSha256: string; checkedAt: string;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
  institution: 'World Bank Group'; producer: 'World Bank itself';
  defaultLicense: 'CC-BY-4.0'; commercialUseDefault: true; attributionRequired: true;
  datasetLabelState: 'default-applies-wb-produced'; commercialAll: false;
  accepted: false; price: null;
}
export function classifyWorldBankInstitutionPage(htmlText: string) {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/The World Bank Group makes data publicly available/i.test(t)) throw new Error('wb institution not found');
  if (!/default license for all Datasets produced by the World Bank itself/i.test(t)) throw new Error('wb default-applies clause not found');
  if (!/including commercial use/i.test(t)) throw new Error('wb commercial clause not found');
  return { institution: 'World Bank Group' as const, producer: 'World Bank itself' as const };
}
export function validateWorldBankInstitutionLicenseDoc(doc: WorldBankInstitutionLicenseDoc, catalogSha256: string): void {
  if (doc.kind !== 'worldbank-institution-license' || doc.source !== 'worldbank') throw new Error('wb inst kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('wb inst catalog sha mismatch');
  if (doc.institution !== 'World Bank Group' || doc.producer !== 'World Bank itself') throw new Error('wb inst invalid');
  if (doc.defaultLicense !== 'CC-BY-4.0' || doc.commercialAll !== false) throw new Error('wb inst license invalid');
  if (doc.evidenceUrl !== 'https://datacatalog.worldbank.org/public-licenses' || doc.httpStatus !== 200) throw new Error('wb inst evidence invalid');
  if (doc.accepted !== false || doc.price !== null) throw new Error('wb inst accepted/price invalid');
}
