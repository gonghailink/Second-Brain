// OBIS 海洋生物多样性出现记录许可/机构核查校验（CMD254·liudi-real-s3c6-1225）
// 许可 checked-restricted：OBIS 数据政策载多数数据 CC BY 4.0、
// 部分数据集 CC BY-NC/CC BY-NC-ND/CC BY-SA 等特定许可、逐数据集
// 核许可、须引用原始数据源与 OBIS；样本两条 CC BY 4.0、一条无
// licence 字段。无一揽子商用再分发，commercialAll=false，
// attributionRequired=true，商用停报掌舵人。机构：OBIS 在
// IOC-UNESCO 框架下运作（数据政策页核；obis.org/about 探针 403、
// obis.org/terms 探针 404 如实登记未绕）。
export interface ObisLicenseCheck { source: 'obis-occurrence'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateObisLicenseCheck(catalogSha256: string, lic: any): ObisLicenseCheck {
  if (!lic || lic.source !== 'obis-occurrence' || lic.verdict !== 'checked-restricted') throw new Error('obis-occurrence license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('obis-occurrence license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('obis-occurrence license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0') || !String(lic.license).includes('each dataset') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('obis-occurrence license name');
  if (!String(lic.institution).includes('IOC-UNESCO') || !String(lic.institution).includes('Ocean Biodiversity Information System')) throw new Error('obis-occurrence institution');
  const urls = ['https://obis.org/data/datapolicy', 'https://manual.obis.org/policy.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('obis-occurrence license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('obis-occurrence license accepted/price');
  return lic as ObisLicenseCheck;
}
